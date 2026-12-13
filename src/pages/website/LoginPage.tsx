import { useRef, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { login } from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

function getSafeRedirect(value: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value, window.location.origin);

    if (url.origin !== window.location.origin ||
        /^\/(?:login|register|forgot-password|reset-password)(?:\/|$)/i.test(url.pathname)) return null;

    const blockedPaths = [
      "/login",
      "/register",
      "/verify-email",
      "/forgot-password",
      "/reset-password",
      "/admin",
    ];

    if (
      blockedPaths.some(
        (path) =>
          url.pathname === path || url.pathname.startsWith(`${path}/`),
      )
    ) {
      return null;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading, portalView, setAuthenticatedSession } = useAuth();
  const { showToast } = usePackage();

  const pending = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const redirectTo = getSafeRedirect(searchParams.get("redirect"));

  const registerPath = redirectTo
    ? `/register?redirect=${encodeURIComponent(redirectTo)}`
    : "/register";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    pending.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});

    try {
      const session = await login(
        {
          email: email.trim(),
          password,
        },
        "user",
      );

      setAuthenticatedSession(session);

      const isSupplier =
        session.user.is_supplier ||
        session.user.role?.toUpperCase() === "SUPPLIER";

      showToast("Signed in successfully.", {
        tone: "success",
      });

      navigate(
        redirectTo ||
          (isSupplier ? "/supplier/dashboard" : "/customer/dashboard"),
        { replace: true },
      );
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not sign in. Please try again.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  if (loading) return <div className="container ek-page" role="status">Checking your account...</div>;
  if (user) {
    return <Navigate to={redirectTo ?? (portalView === "supplier" ? "/supplier/dashboard" : "/customer/dashboard")} replace />;
  }

  if (searchParams.get("mode") === "register") {
    return <Navigate to={registerPath} replace />;
  }

  return (
    <main className="ek-login-page">
      <style>{`
        .ek-login-page {
          padding: clamp(16px, 4vw, 48px);
          color: var(--text);
          background: var(--background);
        }

        .ek-login-shell {
          display: grid;
          grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
          width: 100%;
          max-width: 920px;
          margin-inline: auto;
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: 20px;
          background: var(--surface);
          box-shadow: 0 12px 36px rgb(0 0 0 / 5%);
        }

        .ek-login-intro {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 26px;
          min-width: 0;
          padding: clamp(24px, 3vw, 36px);
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .ek-login-brand {
          width: fit-content;
          color: inherit;
          text-decoration: none;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: .02em;
        }

        .ek-login-intro h2 {
          margin: 0 0 12px;
          color: inherit;
          font-size: clamp(24px, 2.5vw, 32px);
          line-height: 1.25;
        }

        .ek-login-intro-copy {
          margin: 0;
          font-size: 14px;
          line-height: 1.7;
          opacity: .9;
        }

        .ek-login-benefits {
          display: grid;
          gap: 18px;
          padding: 22px 0;
          border-block: 1px solid rgb(255 255 255 / 22%);
        }

        .ek-login-benefit {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }

        .ek-login-icon {
          display: grid;
          place-items: center;
          flex: 0 0 30px;
          height: 30px;
          border-radius: 9px;
          background: rgb(255 255 255 / 13%);
          font-size: 14px;
          font-weight: 700;
        }

        .ek-login-benefit strong {
          display: block;
          margin-bottom: 4px;
          font-size: 14px;
        }

        .ek-login-benefit p {
          margin: 0;
          font-size: 13px;
          line-height: 1.6;
          opacity: .85;
        }

        .ek-login-intro-note {
          margin: 0;
          font-size: 12px;
          line-height: 1.6;
          opacity: .85;
        }

        .ek-login-main {
          min-width: 0;
          padding: clamp(24px, 3.5vw, 40px);
        }

        .ek-login-eyebrow {
          margin: 0 0 8px;
          color: var(--primary);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .1em;
          text-transform: uppercase;
        }

        .ek-login-heading {
          margin: 0;
          color: var(--text);
          font-size: clamp(23px, 2vw, 28px);
          line-height: 1.3;
        }

        .ek-login-description {
          margin: 9px 0 24px;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.6;
        }

        .ek-login-form,
        .ek-login-fields {
          display: grid;
          gap: 18px;
        }

        .ek-login-fields {
          min-width: 0;
          padding: 0;
          margin: 0;
          border: 0;
        }

        .ek-login-field {
          display: grid;
          gap: 8px;
          min-width: 0;
        }

        .ek-login-field label {
          color: var(--text);
          font-size: 13px;
          font-weight: 600;
        }

        .ek-login-field input {
          width: 100%;
          min-width: 0;
          min-height: 46px;
          box-sizing: border-box;
          padding: 11px 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          background: var(--surface);
          color: var(--text);
          font: inherit;
          font-size: 16px;
        }

        .ek-login-field input[aria-invalid="true"] {
          border-color: var(--error, #b42318);
        }

        .ek-login-password-label {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 6px 12px;
        }

        .ek-login-password-label a {
          color: var(--primary);
          font-size: 12px;
          font-weight: 600;
        }

        .ek-login-password {
          position: relative;
        }

        .ek-login-password input {
          padding-right: 66px;
        }

        .ek-login-password-toggle {
          position: absolute;
          inset-block: 1px;
          right: 2px;
          min-width: 60px;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--primary);
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .ek-login-field-error {
          color: var(--error, #b42318);
          font-size: 12px;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .ek-login-page .btn {
          min-height: 46px;
          box-sizing: border-box;
          justify-content: center;
          padding: 11px 16px;
          border-radius: 9px;
          font-size: 14px;
          white-space: normal;
        }

        .ek-login-page button:disabled {
          cursor: not-allowed;
          opacity: .65;
        }

        .ek-login-page input:focus-visible,
        .ek-login-page button:focus-visible,
        .ek-login-page a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        .ek-login-alert {
          margin: 0 0 18px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .ek-login-context {
          margin: 0 0 18px;
          padding: 11px 12px;
          border: 1px solid var(--border);
          border-left: 3px solid var(--primary);
          border-radius: 9px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.6;
        }

        .ek-login-register {
          display: grid;
          gap: 12px;
          padding-top: 22px;
          margin-top: 24px;
          border-top: 1px solid var(--border);
        }

        .ek-login-register p {
          margin: 0;
          color: var(--muted);
          font-size: 13px;
          text-align: center;
        }

        .ek-login-account-note {
          margin: 18px 0 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.65;
          text-align: center;
        }

        @media (hover: hover) {
          .ek-login-password-toggle:hover {
            text-decoration: underline;
          }
        }

        @media (max-width: 700px) {
          .ek-login-shell {
            grid-template-columns: minmax(0, 1fr);
            max-width: 480px;
            border-radius: 16px;
          }

          .ek-login-intro {
            gap: 12px;
            padding: 20px;
          }

          .ek-login-brand {
            font-size: 12px;
          }

          .ek-login-intro h2 {
            margin-bottom: 7px;
            font-size: 22px;
          }

          .ek-login-intro-copy {
            font-size: 13px;
            line-height: 1.55;
          }

          .ek-login-benefits,
          .ek-login-intro-note {
            display: none;
          }

          .ek-login-main {
            padding: 24px 20px;
          }

          .ek-login-description {
            margin-bottom: 20px;
          }
        }

        @media (max-width: 360px) {
          .ek-login-page {
            padding: 10px;
          }

          .ek-login-main {
            padding: 22px 16px;
          }

          .ek-login-intro {
            padding: 18px 16px;
          }
        }
      `}</style>

      <section
        className="ek-login-shell"
        aria-labelledby="ek-login-heading"
      >
        <aside className="ek-login-intro">
          <Link className="ek-login-brand" to="/">
            Event Karya
          </Link>

          <div>
            <h2>Your next event starts here.</h2>
            <p className="ek-login-intro-copy">
              Explore services, organise your event and keep track of
              your requests.
            </p>
          </div>

          <div className="ek-login-benefits">
            <div className="ek-login-benefit">
              <span className="ek-login-icon" aria-hidden="true">
                ✓
              </span>
              <div>
                <strong>Plan with clarity</strong>
                <p>Keep your shortlisted services and requirements together.</p>
              </div>
            </div>

            <div className="ek-login-benefit">
              <span className="ek-login-icon" aria-hidden="true">
                ✓
              </span>
              <div>
                <strong>Follow your requests</strong>
                <p>Return to your dashboard to see progress and updates.</p>
              </div>
            </div>

            <div className="ek-login-benefit">
              <span className="ek-login-icon" aria-hidden="true">
                ✓
              </span>
              <div>
                <strong>Manage your business</strong>
                <p>Use your supplier account to manage listings and leads.</p>
              </div>
            </div>
          </div>

          <p className="ek-login-intro-note">
            One account for planning events and offering your services.
          </p>
        </aside>

        <div className="ek-login-main">
          <p className="ek-login-eyebrow">Sign in</p>

          <h1 id="ek-login-heading" className="ek-login-heading">
            Welcome back
          </h1>

          <p className="ek-login-description">
            Enter your registered email and password to continue.
          </p>

          {redirectTo && (
            <p className="ek-login-context">
              Sign in to continue where you left off.
            </p>
          )}

          {error && (
            <p
              id="ek-login-error"
              className="alert alert-error ek-login-alert"
              role="alert"
            >
              {error}
            </p>
          )}

          <form
            className="ek-login-form"
            onSubmit={handleSubmit}
            aria-busy={isSubmitting}
          >
            <fieldset
              className="ek-login-fields"
              disabled={isSubmitting}
            >
              <div className="ek-login-field">
                <label htmlFor="ek-login-email">Email address *</label>

                <input
                  id="ek-login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={
                    fieldErrors.email ? "ek-login-email-error" : undefined
                  }
                />

                {fieldErrors.email && (
                  <span
                    id="ek-login-email-error"
                    className="ek-login-field-error"
                  >
                    {fieldErrors.email}
                  </span>
                )}
              </div>

              <div className="ek-login-field">
                <div className="ek-login-password-label">
                  <label htmlFor="ek-login-password">Password *</label>

                  <Link to="/forgot-password">
                    Forgot password?
                  </Link>
                </div>

                <div className="ek-login-password">
                  <input
                    id="ek-login-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password
                        ? "ek-login-password-error"
                        : undefined
                    }
                  />

                  <button
                    type="button"
                    className="ek-login-password-toggle"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    aria-pressed={showPassword}
                    aria-controls="ek-login-password"
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>

                {fieldErrors.password && (
                  <span
                    id="ek-login-password-error"
                    className="ek-login-field-error"
                  >
                    {fieldErrors.password}
                  </span>
                )}
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Signing in…" : "Sign in →"}
              </button>
            </fieldset>
          </form>

          <div className="ek-login-register">
            <p>New to Event Karya?</p>

            <Link className="btn btn-secondary" to={registerPath}>
              Create an account
            </Link>
          </div>

          <p className="ek-login-account-note">
            Customers and suppliers use the same sign-in.
            Supplier access depends on your account permissions and
            approval status.
          </p>
        </div>
      </section>
    </main>
  );
}