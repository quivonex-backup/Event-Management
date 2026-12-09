import { Link } from "react-router-dom";

import { useAuth } from "../../context/AuthContext";

const CURRENT_YEAR = new Date().getFullYear();

export function WebsiteFooter() {
  const { user, portalView } = useAuth();
  const isSupplier = Boolean(
    user?.is_supplier || user?.role?.toUpperCase() === "SUPPLIER",
  );

  return (
    <footer className="ek-footer">
      <style>{`
        .ek-footer {
          margin-top: auto;
          background: var(--surface);
          color: var(--text);
          border-top: 1px solid var(--border);
        }

        .ek-footer-main {
          padding-block: clamp(2.5rem, 4.5vw, 3.5rem) clamp(1.75rem, 3vw, 2.5rem);
          display: grid;
          grid-template-columns: 1.55fr repeat(2, minmax(0, 1fr)) 1.25fr;
          gap: clamp(1.75rem, 3.5vw, 2.75rem);
          align-items: start;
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
          gap: 0.55rem;
          align-items: center;
          flex-wrap: wrap;
        }

        .ek-social-pill {
          width: 2.25rem;
          height: 2.25rem;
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
          border-color: var(--plum);
          color: var(--plum);
          transform: translateY(-2px);
        }

        .ek-footer-heading {
          margin: 0 0 0.95rem;
          font-family: var(--font-display);
          font-size: 0.85rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--plum);
        }

        .ek-footer-links {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 0.65rem;
        }

        .ek-footer-links a,
        .ek-footer-contact-item {
          color: var(--muted);
          font-size: 0.9rem;
          font-weight: 500;
          text-decoration: none;
          line-height: 1.45;
          transition: color 160ms ease-out;
        }

        .ek-footer-links a:hover,
        .ek-footer-contact-link:hover {
          color: var(--plum);
        }

        .ek-footer-bottom {
          border-top: 1px solid var(--border);
          padding-block: 1.15rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.85rem;
          font-size: 0.84rem;
          color: var(--muted);
        }

        .ek-footer-bottom-links {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 1.15rem;
        }

        .ek-footer-bottom-links a {
          color: var(--muted);
          text-decoration: none;
          font-weight: 500;
        }

        .ek-footer-bottom-links a:hover {
          color: var(--plum);
        }

        @media (max-width: 58rem) {
          .ek-footer-main {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 34rem) {
          .ek-footer-main {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="container">
        <div className="ek-footer-main">
          <div>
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
            <div className="ek-social-row" aria-label="Social media">
              <a
                href="#main-content"
                className="ek-social-pill"
                aria-label="Instagram"
                title="Instagram"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a
                href="#main-content"
                className="ek-social-pill"
                aria-label="LinkedIn"
                title="LinkedIn"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                  <rect x="2" y="9" width="4" height="12" />
                  <circle cx="4" cy="4" r="2" />
                </svg>
              </a>
              <a
                href="#main-content"
                className="ek-social-pill"
                aria-label="YouTube"
                title="YouTube"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
                  <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
                </svg>
              </a>
              <a
                href="mailto:support@eventkarya.in"
                className="ek-social-pill"
                aria-label="Email Event Karya"
                title="Email support"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </a>
            </div>
          </div>

          <div>
            <h3 className="ek-footer-heading">Quick Links</h3>
            <ul className="ek-footer-links">
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/services">Find Suppliers</Link>
              </li>
              <li>
                <Link to="/package-builder">Build Event Package</Link>
              </li>
              <li>
                <Link to="/customer/dashboard">My Requests</Link>
              </li>
              <li>
                <Link to="/customer/notifications">Notifications</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="ek-footer-heading">For Suppliers</h3>
            <ul className="ek-footer-links">
              <li>
                <Link to="/supplier/profile">Become a Supplier</Link>
              </li>
              <li>
                <Link to="/supplier/dashboard">Supplier Dashboard</Link>
              </li>
              <li>
                <Link to="/subscription-plans">Plans &amp; Pricing</Link>
              </li>
              <li>
                <Link to="/supplier/listings">Manage Listings</Link>
              </li>
              <li>
                <Link to="/supplier/leads">Leads &amp; Quotes</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="ek-footer-heading">Contact &amp; Support</h3>
            <div className="ek-footer-links">
              <a
                href="mailto:support@eventkarya.in"
                className="ek-footer-contact-item ek-footer-contact-link"
              >
                support@eventkarya.in
              </a>
              <span className="ek-footer-contact-item">
                +91 20 4850 9900 (9 AM – 8 PM)
              </span>
              <span className="ek-footer-contact-item">
                Pune · Mumbai · Delhi NCR · Bengaluru
              </span>
              <Link
                to="/customer/support"
                className="ek-footer-contact-link"
                style={{ color: "var(--primary)", fontWeight: 600 }}
              >
                Help Center →
              </Link>
            </div>
          </div>
        </div>

        <div className="ek-footer-bottom">
          <span>© {CURRENT_YEAR} Event Karya · All rights reserved.</span>
          <div className="ek-footer-bottom-links">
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
                <Link to="/supplier/profile">Supplier Onboarding</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}

export default WebsiteFooter;
