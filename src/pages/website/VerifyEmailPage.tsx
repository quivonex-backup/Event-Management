import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  sendVerificationOTP,
  verifyAccountOTP,
} from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { useAuth } from "../../context/AuthContext";

export default function VerifyEmailPage() {
  const {
    user,
    loading,
    portalView,
    updateUserAndTokens,
  } = useAuth();

  const pending = useRef(false);

  const [otp, setOtp] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const supplier =
    user?.is_supplier || user?.role?.toUpperCase() === "SUPPLIER";

  const dashboard =
    supplier && portalView === "supplier"
      ? "/supplier/dashboard"
      : "/customer/dashboard";

  useEffect(() => {
    if (!resendAt) return;

    function tick() {
      setCooldown(
        Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)),
      );
    }

    tick();
    const timer = window.setInterval(tick, 1000);

    return () => window.clearInterval(timer);
  }, [resendAt]);

  function clearFeedback() {
    setError("");
    setMessage("");
    setFieldErrors({});
  }

  async function sendCode() {
    if (
      pending.current ||
      Date.now() < resendAt ||
      !user ||
      user.is_verified
    ) {
      return;
    }

    pending.current = true;
    setBusy("send");
    clearFeedback();

    try {
      const result = await sendVerificationOTP("user");

      setOtp("");
      setResendAt(Date.now() + 60_000);
      setCooldown(60);
      setMessage(
        result.message || "Code sent. Check your inbox and spam folder.",
      );
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not send the code. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending.current || !user || user.is_verified) return;

    clearFeedback();

    if (!/^\d{4,8}$/.test(otp)) {
      setFieldErrors({
        otp: "Enter the verification code from your email.",
      });
      return;
    }

    pending.current = true;
    setBusy("verify");

    try {
      const result = await verifyAccountOTP(otp, "user");

      if (!result.user?.is_verified) {
        throw new Error("Verification could not be confirmed. Please retry.");
      }

      updateUserAndTokens(result.user);
      setOtp("");
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not verify your email. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  const otpError = fieldErrors.otp || fieldErrors.code;

  return (
    <main className="account-verify-page">
      <style>{`
        .account-verify-page {
          padding: clamp(16px, 4vw, 48px);
          color: var(--text);
        }

        .account-verify-card {
          width: 100%;
          max-width: 480px;
          box-sizing: border-box;
          margin-inline: auto;
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: 16px;
          background: var(--surface);
          box-shadow: 0 8px 28px rgb(0 0 0 / 5%);
        }

        .account-verify-banner {
          padding: 20px 24px;
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .account-verify-banner p {
          margin: 0;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: .06em;
          text-transform: uppercase;
        }

        .account-verify-banner strong {
          display: block;
          margin-top: 8px;
          font-size: 20px;
          line-height: 1.4;
        }

        .account-verify-body {
          padding: 24px;
        }

        .account-verify-body h1 {
          margin: 0;
          font-size: 24px;
          line-height: 1.3;
          color: var(--text);
        }

        .account-verify-copy {
          margin: 10px 0 20px;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.65;
        }

        .account-verify-email {
          margin-bottom: 18px;
          padding: 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          font-size: 14px;
          overflow-wrap: anywhere;
        }

        .account-verify-email span {
          display: block;
          margin-bottom: 5px;
          color: var(--muted);
          font-size: 12px;
        }

        .account-verify-form,
        .account-verify-actions {
          display: grid;
          gap: 12px;
          min-width: 0;
        }

        .account-verify-field {
          display: grid;
          gap: 8px;
          min-width: 0;
        }

        .account-verify-field label {
          font-size: 13px;
          font-weight: 600;
        }

        .account-verify-field input {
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
          letter-spacing: .12em;
        }

        .account-verify-field input[aria-invalid="true"] {
          border-color: var(--error, #b42318);
        }

        .account-verify-error {
          color: var(--error, #b42318);
          font-size: 12px;
          line-height: 1.5;
        }

        .account-verify-hint {
          margin: 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .account-verify-body .alert {
          margin: 0 0 16px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .account-verify-body .btn {
          min-height: 46px;
          box-sizing: border-box;
          justify-content: center;
          padding: 11px 16px;
          border-radius: 9px;
          font-size: 14px;
          white-space: normal;
        }

        .account-verify-body button:disabled {
          cursor: not-allowed;
          opacity: .65;
        }

        .account-verify-body input:focus-visible,
        .account-verify-body button:focus-visible,
        .account-verify-body a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        .account-verify-back {
          display: inline-flex;
          align-items: center;
          min-height: 44px;
          margin-top: 12px;
          color: var(--primary);
          font-size: 13px;
          font-weight: 600;
        }

        @media (max-width: 400px) {
          .account-verify-body,
          .account-verify-banner {
            padding: 20px 16px;
          }

          .account-verify-body h1 {
            font-size: 22px;
          }
        }
      `}</style>

      <section
        className="account-verify-card"
        aria-labelledby="account-verify-title"
      >
        <header className="account-verify-banner">
          <p>Event Karya · Account verification</p>
          <strong>Confirm your email address</strong>
        </header>

        <div className="account-verify-body">
          {loading ? (
            <div role="status">
              <h1 id="account-verify-title">Checking your account…</h1>
              <p className="account-verify-copy">Please wait a moment.</p>
            </div>
          ) : !user ? (
            <>
              <h1 id="account-verify-title">Sign in to continue</h1>

              <p className="account-verify-copy">
                Sign in to verify your existing account. New users verify
                their email during registration.
              </p>

              <div className="account-verify-actions">
                <Link
                  className="btn btn-primary"
                  to="/login?redirect=%2Fverify-email"
                >
                  Sign in →
                </Link>
                <Link className="btn btn-secondary" to="/register">
                  Create an account
                </Link>
              </div>
            </>
          ) : user.is_verified ? (
            <>
              <h1 id="account-verify-title">Email verified ✓</h1>

              <p className="account-verify-copy" role="status">
                Your email is verified. Continue to your dashboard to
                manage your account.
              </p>

              <div className="account-verify-email">
                <span>Verified email</span>
                <strong>{user.email}</strong>
              </div>

              <div className="account-verify-actions">
                <Link className="btn btn-primary" to={dashboard}>
                  Open my dashboard →
                </Link>
                <Link className="btn btn-secondary" to="/services">
                  Browse services
                </Link>
              </div>
            </>
          ) : (
            <>
              <h1 id="account-verify-title">Verify your email</h1>

              <p className="account-verify-copy">
                Request a code or enter the code you have already received.
              </p>

              <div className="account-verify-email">
                <span>Account email</span>
                <strong>{user.email}</strong>
              </div>

              {message && (
                <p className="alert alert-success" role="status">
                  {message}
                </p>
              )}

              {error && (
                <p className="alert alert-error" role="alert">
                  {error}
                </p>
              )}

              <form
                className="account-verify-form"
                onSubmit={verifyCode}
                aria-busy={busy !== null}
              >
                <div className="account-verify-field">
                  <label htmlFor="account-verify-code">
                    Verification code *
                  </label>

                  <input
                    id="account-verify-code"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={8}
                    pattern="[0-9]{4,8}"
                    required
                    value={otp}
                    disabled={busy !== null}
                    onChange={(event) => {
                      setOtp(event.target.value.replace(/\D/g, ""));
                      setFieldErrors({});
                    }}
                    placeholder="Enter your email code"
                    aria-invalid={Boolean(otpError)}
                    aria-describedby={
                      otpError ? "account-verify-code-error" : undefined
                    }
                  />

                  {otpError && (
                    <span
                      id="account-verify-code-error"
                      className="account-verify-error"
                    >
                      {otpError}
                    </span>
                  )}
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={busy !== null || !/^\d{4,8}$/.test(otp)}
                >
                  {busy === "verify" ? "Verifying…" : "Verify email →"}
                </button>

                <button
                  className="btn btn-secondary"
                  type="button"
                  disabled={busy !== null || cooldown > 0}
                  onClick={() => void sendCode()}
                >
                  {busy === "send"
                    ? "Sending…"
                    : cooldown > 0
                      ? `Resend in ${cooldown}s`
                      : "Send verification code"}
                </button>

                <p className="account-verify-hint">
                  Resending is available after 60 seconds. This countdown
                  does not indicate code expiry.
                </p>
              </form>

              <Link className="account-verify-back" to={dashboard}>
                ← Back to dashboard
              </Link>
            </>
          )}
        </div>
      </section>
    </main>
  );
}