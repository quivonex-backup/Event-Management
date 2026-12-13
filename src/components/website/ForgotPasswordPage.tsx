import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { forgotPassword } from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { usePackage } from "../../context/PackageContext";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = usePackage();
  const pending = useRef(false);

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const normalizedEmail = email.trim().toLowerCase();

  const resetPath = normalizedEmail
    ? `/reset-password?email=${encodeURIComponent(normalizedEmail)}`
    : "/reset-password";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending.current) return;

    if (!normalizedEmail) {
      setFieldErrors({
        email: "Enter your registered email address.",
      });
      return;
    }

    pending.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});

    try {
      await forgotPassword(normalizedEmail);

      showToast(
        "If this email is registered, a reset code has been sent. Check your inbox and spam folder.",
        { tone: "info" },
      );

      navigate(
        `/reset-password?email=${encodeURIComponent(normalizedEmail)}`,
        {
          state: {
            email: normalizedEmail,
            sentJustNow: true,
            sentAt: Date.now(),
          },
        },
      );
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));

      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not request a reset code. Please try again.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <main className="ek-forgot-page">
      <style>{`
        .ek-forgot-page {
          padding: clamp(16px, 4vw, 48px);
          background: var(--background);
          color: var(--text);
        }

        .ek-forgot-shell {
          display: grid;
          grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr);
          width: 100%;
          max-width: 900px;
          margin-inline: auto;
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: 20px;
          background: var(--surface);
          box-shadow: 0 12px 36px rgb(0 0 0 / 5%);
        }

        .ek-forgot-aside {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 24px;
          min-width: 0;
          padding: clamp(24px, 3vw, 36px);
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .ek-forgot-brand {
          width: fit-content;
          color: inherit;
          font-size: 14px;
          font-weight: 700;
          text-decoration: none;
        }

        .ek-forgot-aside h2 {
          margin: 0 0 10px;
          color: inherit;
          font-size: clamp(23px, 2.4vw, 30px);
          line-height: 1.3;
        }

        .ek-forgot-aside-copy {
          margin: 0;
          font-size: 14px;
          line-height: 1.65;
          opacity: .9;
        }

        .ek-forgot-guide {
          display: grid;
          gap: 18px;
          padding: 20px 0;
          margin: 0;
          border-block: 1px solid rgb(255 255 255 / 22%);
          list-style: none;
        }

        .ek-forgot-guide li {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }

        .ek-forgot-number {
          display: grid;
          place-items: center;
          flex: 0 0 29px;
          height: 29px;
          border-radius: 9px;
          background: rgb(255 255 255 / 13%);
          font-size: 13px;
          font-weight: 700;
        }

        .ek-forgot-guide strong {
          display: block;
          margin-bottom: 4px;
          font-size: 14px;
        }

        .ek-forgot-guide p {
          margin: 0;
          font-size: 13px;
          line-height: 1.6;
          opacity: .85;
        }

        .ek-forgot-security {
          margin: 0;
          font-size: 12px;
          line-height: 1.6;
          opacity: .85;
        }

        .ek-forgot-main {
          min-width: 0;
          padding: clamp(24px, 3.5vw, 38px);
        }

        .ek-forgot-back {
          display: inline-flex;
          align-items: center;
          min-height: 44px;
          margin-bottom: 16px;
          color: var(--primary);
          font-size: 13px;
          font-weight: 600;
          text-decoration: none;
        }

        .ek-forgot-progress {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          margin-bottom: 20px;
          color: var(--muted);
          font-size: 12px;
        }

        .ek-forgot-progress strong {
          color: var(--primary);
        }

        .ek-forgot-progress-number {
          display: grid;
          place-items: center;
          width: 25px;
          height: 25px;
          border-radius: 50%;
          background: var(--primary);
          color: var(--on-primary, #fff);
          font-size: 12px;
          font-weight: 700;
        }

        .ek-forgot-heading {
          margin: 0;
          color: var(--text);
          font-size: clamp(22px, 2vw, 27px);
          line-height: 1.3;
        }

        .ek-forgot-description {
          margin: 10px 0 22px;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.65;
        }

        .ek-forgot-form {
          display: grid;
          gap: 18px;
        }

        .ek-forgot-field {
          display: grid;
          gap: 8px;
          min-width: 0;
        }

        .ek-forgot-field label {
          font-size: 13px;
          font-weight: 600;
        }

        .ek-forgot-field input {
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

        .ek-forgot-field input[aria-invalid="true"] {
          border-color: var(--error, #b42318);
        }

        .ek-forgot-hint {
          color: var(--muted);
          font-size: 12px;
          line-height: 1.55;
        }

        .ek-forgot-field-error {
          color: var(--error, #b42318);
          font-size: 12px;
          line-height: 1.55;
          overflow-wrap: anywhere;
        }

        .ek-forgot-alert {
          margin: 0 0 18px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .ek-forgot-page .btn {
          min-height: 46px;
          box-sizing: border-box;
          justify-content: center;
          padding: 11px 16px;
          border-radius: 9px;
          font-size: 14px;
          white-space: normal;
        }

        .ek-forgot-page button:disabled {
          cursor: not-allowed;
          opacity: .65;
        }

        .ek-forgot-page input:focus-visible,
        .ek-forgot-page button:focus-visible,
        .ek-forgot-page a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        .ek-forgot-footer {
          display: grid;
          gap: 10px;
          padding-top: 18px;
          margin-top: 24px;
          border-top: 1px solid var(--border);
          color: var(--muted);
          font-size: 13px;
          line-height: 1.6;
        }

        .ek-forgot-footer p {
          margin: 0;
        }

        .ek-forgot-footer a {
          color: var(--primary);
          font-weight: 600;
        }

        .ek-forgot-code-link {
          display: flex;
          align-items: center;
          min-height: 44px;
          width: fit-content;
        }

        @media (max-width: 700px) {
          .ek-forgot-shell {
            grid-template-columns: minmax(0, 1fr);
            max-width: 480px;
            border-radius: 16px;
          }

          .ek-forgot-aside {
            gap: 12px;
            padding: 20px;
          }

          .ek-forgot-brand {
            font-size: 12px;
          }

          .ek-forgot-aside h2 {
            margin-bottom: 7px;
            font-size: 22px;
          }

          .ek-forgot-aside-copy {
            font-size: 13px;
          }

          .ek-forgot-guide,
          .ek-forgot-security {
            display: none;
          }

          .ek-forgot-main {
            padding: 18px 20px 24px;
          }

          .ek-forgot-back {
            margin-bottom: 12px;
          }
        }

        @media (max-width: 360px) {
          .ek-forgot-page {
            padding: 10px;
          }

          .ek-forgot-aside {
            padding: 18px 16px;
          }

          .ek-forgot-main {
            padding: 16px 16px 22px;
          }
        }
      `}</style>

      <div className="ek-forgot-shell">
        <aside className="ek-forgot-aside">
          <Link className="ek-forgot-brand" to="/">
            Event Karya
          </Link>

          <div>
            <h2>Let’s get you back in.</h2>

            <p className="ek-forgot-aside-copy">
              Reset your password and return to your event plans,
              requests and business.
            </p>
          </div>

          <ol className="ek-forgot-guide">
            <li>
              <span className="ek-forgot-number" aria-hidden="true">
                1
              </span>
              <div>
                <strong>Enter your email</strong>
                <p>Use the email address registered to your account.</p>
              </div>
            </li>

            <li>
              <span className="ek-forgot-number" aria-hidden="true">
                2
              </span>
              <div>
                <strong>Check your inbox</strong>
                <p>Look for your reset code, including in your spam folder.</p>
              </div>
            </li>

            <li>
              <span className="ek-forgot-number" aria-hidden="true">
                3
              </span>
              <div>
                <strong>Choose a new password</strong>
                <p>Enter the code and set a strong password.</p>
              </div>
            </li>
          </ol>

          <p className="ek-forgot-security">
            Never share your reset code or password with anyone.
          </p>
        </aside>

        <section
          className="ek-forgot-main"
          aria-labelledby="ek-forgot-title"
        >
          <Link className="ek-forgot-back" to="/login">
            ← Back to sign in
          </Link>

          <div
            className="ek-forgot-progress"
            aria-label="Step 1 of 2: Request reset code"
          >
            <span
              className="ek-forgot-progress-number"
              aria-hidden="true"
            >
              1
            </span>
            <strong>Request code</strong>
            <span aria-hidden="true">→</span>
            <span>Reset password</span>
          </div>

          <h1 id="ek-forgot-title" className="ek-forgot-heading">
            Forgot your password?
          </h1>

          <p className="ek-forgot-description">
            Enter your registered email address. If an account exists,
            we’ll send you a verification code.
          </p>

          {error && (
            <p
              className="alert alert-error ek-forgot-alert"
              role="alert"
            >
              {error}
            </p>
          )}

          <form
            className="ek-forgot-form"
            onSubmit={handleSubmit}
            aria-busy={isSubmitting}
          >
            <div className="ek-forgot-field">
              <label htmlFor="ek-forgot-email">
                Email address *
              </label>

              <input
                id="ek-forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                placeholder="you@example.com"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setError("");
                  setFieldErrors({});
                }}
                disabled={isSubmitting}
                required
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email
                    ? "ek-forgot-email-error"
                    : "ek-forgot-email-hint"
                }
              />

              {fieldErrors.email ? (
                <span
                  id="ek-forgot-email-error"
                  className="ek-forgot-field-error"
                >
                  {fieldErrors.email}
                </span>
              ) : (
                <span
                  id="ek-forgot-email-hint"
                  className="ek-forgot-hint"
                >
                  Use the same email you use to sign in.
                </span>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Requesting code…" : "Send reset code →"}
            </button>
          </form>

          <div className="ek-forgot-footer">
            <Link
              className="ek-forgot-code-link"
              to={resetPath}
              state={{ email: normalizedEmail }}
            >
              Already have a code? Reset password →
            </Link>

            <p>
              Customers and suppliers recover access through the same
              registered account.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}