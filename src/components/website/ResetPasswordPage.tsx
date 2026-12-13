import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";

import { forgotPassword, resetPassword } from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { OtpInputBoxes } from "../ui/PlatformUI";
import { usePackage } from "../../context/PackageContext";

type RecoveryState = {
  email: string;
  sentAt: number;
};

function readRecoveryState(
  state: unknown,
  query: URLSearchParams,
): RecoveryState {
  const fallback = query.get("email") ?? "";

  if (typeof state !== "object" || state === null) {
    return { email: fallback, sentAt: 0 };
  }

  const value = state as Record<string, unknown>;

  return {
    email:
      typeof value.email === "string" && value.email
        ? value.email
        : fallback,
    sentAt:
      typeof value.sentAt === "number" && Number.isFinite(value.sentAt)
        ? value.sentAt
        : value.sentJustNow === true
          ? Date.now()
          : 0,
  };
}

function getStrength(password: string) {
  let score = 0;

  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 1) {
    return {
      width: 25,
      label: "Weak",
      color: "var(--error, #b42318)",
    };
  }

  if (score === 2) {
    return {
      width: 50,
      label: "Fair",
      color: "var(--warn, #a16207)",
    };
  }

  if (score === 3) {
    return {
      width: 75,
      label: "Good",
      color: "var(--primary)",
    };
  }

  return {
    width: 100,
    label: "Strong",
    color: "var(--success, #15803d)",
  };
}

export default function ResetPasswordPage() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { showToast } = usePackage();

  const [initial] = useState(() =>
    readRecoveryState(location.state, searchParams),
  );

  const pending = useRef(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const successHeading = useRef<HTMLHeadingElement>(null);

  const [email, setEmail] = useState(initial.email);
  const [otp, setOtp] = useState("");
  const [manualCodeMode, setManualCodeMode] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const [resendAt, setResendAt] = useState(
    initial.sentAt ? initial.sentAt + 60_000 : 0,
  );

  const [cooldown, setCooldown] = useState(() =>
    Math.max(
      0,
      Math.ceil((initial.sentAt + 60_000 - Date.now()) / 1000),
    ),
  );

  const [busy, setBusy] = useState<"reset" | "resend" | null>(null);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(
    initial.sentAt
      ? "If this email is registered, a reset code has been sent. Check your inbox and spam folder."
      : "",
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const cleanEmail = email.trim().toLowerCase();
  const strength = getStrength(newPassword);
  const mismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;
  const matches =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  const timerLabel = `${String(Math.floor(cooldown / 60)).padStart(
    2,
    "0",
  )}:${String(cooldown % 60).padStart(2, "0")}`;

  useEffect(() => {
    if (!resendAt) return;

    function updateCountdown() {
      setCooldown(
        Math.max(0, Math.ceil((resendAt - Date.now()) / 1000)),
      );
    }

    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);

    return () => window.clearInterval(timer);
  }, [resendAt]);

  useEffect(() => {
    if (completed) successHeading.current?.focus();
  }, [completed]);

  function clearFeedback() {
    setError("");
    setFieldErrors({});
    setMessage("");
  }

  async function handleResend() {
    if (pending.current || Date.now() < resendAt) return;

    if (!emailInput.current?.reportValidity()) return;

    pending.current = true;
    setBusy("resend");
    clearFeedback();

    try {
      await forgotPassword(cleanEmail);

      setOtp("");
      setResendAt(Date.now() + 60_000);
      setCooldown(60);

      setMessage(
        "If this email is registered, a new reset code has been sent. Use the latest code from your inbox.",
      );
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not resend the code. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    clearFeedback();

    const cleanOtp = otp.replace(/\s+/g, "");

    if (
      manualCodeMode
        ? !/^\d{4,8}$/.test(cleanOtp)
        : !/^\d{6}$/.test(cleanOtp)
    ) {
      setFieldErrors({
        otp: manualCodeMode
          ? "Enter the 4–8 digit code from your email."
          : "Enter the complete six-digit code.",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFieldErrors({
        confirm_password: "Passwords do not match.",
      });
      return;
    }

    pending.current = true;
    setBusy("reset");

    try {
      await resetPassword({
        email: cleanEmail,
        otp: cleanOtp,
        new_password: newPassword,
      });

      setNewPassword("");
      setConfirmPassword("");
      setOtp("");
      setCompleted(true);

      showToast("Password updated. Sign in with your new password.", {
        tone: "success",
      });
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not reset your password. Please try again.",
      );
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  function fieldError(name: string) {
    const text =
      name === "otp"
        ? fieldErrors.otp || fieldErrors.code
        : fieldErrors[name];

    return text ? (
      <span id={`reset-error-${name}`} className="ek-rp-error">
        {text}
      </span>
    ) : null;
  }

  return (
    <main className="ek-rp-page">
      <style>{`
        .ek-rp-page {
          padding: clamp(16px, 4vw, 48px);
          background: var(--background);
          color: var(--text);
        }

        .ek-rp-shell {
          display: grid;
          grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr);
          width: 100%;
          max-width: 940px;
          margin-inline: auto;
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: 20px;
          background: var(--surface);
          box-shadow: 0 12px 36px rgb(0 0 0 / 5%);
        }

        .ek-rp-aside {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 24px;
          min-width: 0;
          padding: clamp(24px, 3vw, 36px);
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .ek-rp-brand {
          width: fit-content;
          color: inherit;
          font-size: 14px;
          font-weight: 700;
          text-decoration: none;
        }

        .ek-rp-aside h2 {
          margin: 0 0 12px;
          color: inherit;
          font-size: clamp(24px, 2.4vw, 30px);
          line-height: 1.3;
        }

        .ek-rp-aside p {
          margin: 0;
          font-size: 14px;
          line-height: 1.7;
          opacity: .9;
        }

        .ek-rp-guide {
          display: grid;
          gap: 16px;
          padding: 20px 0;
          margin: 0;
          border-block: 1px solid rgb(255 255 255 / 22%);
          list-style: none;
        }

        .ek-rp-guide li {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          font-size: 13px;
          line-height: 1.6;
        }

        .ek-rp-check {
          display: grid;
          place-items: center;
          flex: 0 0 25px;
          height: 25px;
          border-radius: 8px;
          background: rgb(255 255 255 / 13%);
        }

        .ek-rp-aside .ek-rp-security {
          font-size: 12px;
        }

        .ek-rp-main {
          min-width: 0;
          padding: clamp(24px, 3vw, 36px);
        }

        .ek-rp-back {
          display: inline-flex;
          align-items: center;
          min-height: 44px;
          margin-bottom: 12px;
          color: var(--primary);
          font-size: 13px;
          font-weight: 600;
        }

        .ek-rp-step {
          margin: 0 0 10px;
          color: var(--primary);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: .08em;
          text-transform: uppercase;
        }

        .ek-rp-heading {
          margin: 0;
          color: var(--text);
          font-size: clamp(22px, 2vw, 27px);
          line-height: 1.3;
        }

        .ek-rp-description {
          margin: 9px 0 20px;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.6;
        }

        .ek-rp-form,
        .ek-rp-field {
          display: grid;
          gap: 8px;
          min-width: 0;
        }

        .ek-rp-form {
          gap: 17px;
        }

        .ek-rp-field label,
        .ek-rp-code-label {
          font-size: 13px;
          font-weight: 600;
        }

        .ek-rp-field input {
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

        .ek-rp-field input[aria-invalid="true"] {
          border-color: var(--error, #b42318);
        }

        .ek-rp-code-header,
        .ek-rp-resend,
        .ek-rp-footer {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px 12px;
        }

        .ek-rp-password {
          position: relative;
        }

        .ek-rp-password input {
          padding-right: 66px;
        }

        .ek-rp-toggle {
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

        .ek-rp-text-button {
          min-height: 44px;
          padding: 4px 0;
          border: 0;
          background: transparent;
          color: var(--primary);
          font-size: 12px;
          font-weight: 600;
          text-align: left;
          cursor: pointer;
        }

        .ek-rp-hint,
        .ek-rp-error {
          font-size: 12px;
          line-height: 1.55;
          overflow-wrap: anywhere;
        }

        .ek-rp-hint {
          color: var(--muted);
        }

        .ek-rp-error {
          color: var(--error, #b42318);
        }

        .ek-rp-alert {
          margin: 0 0 16px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .ek-rp-strength {
          display: grid;
          gap: 6px;
        }

        .ek-rp-strength-track {
          height: 4px;
          overflow: hidden;
          border-radius: 99px;
          background: var(--border);
        }

        .ek-rp-strength-fill {
          height: 100%;
          border-radius: inherit;
        }

        .ek-rp-page .btn {
          min-height: 46px;
          box-sizing: border-box;
          justify-content: center;
          padding: 11px 16px;
          border-radius: 9px;
          font-size: 14px;
          white-space: normal;
        }

        .ek-rp-page button:disabled {
          cursor: not-allowed;
          opacity: .6;
        }

        .ek-rp-page input:focus-visible,
        .ek-rp-page button:focus-visible,
        .ek-rp-page a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        .ek-rp-footer {
          margin-top: 22px;
          padding-top: 16px;
          border-top: 1px solid var(--border);
          font-size: 13px;
        }

        .ek-rp-footer a {
          display: inline-flex;
          align-items: center;
          min-height: 44px;
          color: var(--primary);
          font-weight: 600;
        }

        .ek-rp-success {
          display: grid;
          gap: 16px;
          padding-block: 16px;
        }

        .ek-rp-success-icon {
          display: grid;
          place-items: center;
          width: 48px;
          height: 48px;
          border: 1px solid var(--border);
          border-radius: 50%;
          color: var(--success, #15803d);
          font-size: 24px;
          font-weight: 700;
        }

        .ek-rp-success .ek-rp-description {
          margin-bottom: 0;
        }

        @media (max-width: 700px) {
          .ek-rp-shell {
            grid-template-columns: minmax(0, 1fr);
            max-width: 480px;
            border-radius: 16px;
          }

          .ek-rp-aside {
            gap: 12px;
            padding: 20px;
          }

          .ek-rp-brand {
            font-size: 12px;
          }

          .ek-rp-aside h2 {
            margin-bottom: 7px;
            font-size: 22px;
          }

          .ek-rp-aside p {
            font-size: 13px;
            line-height: 1.55;
          }

          .ek-rp-guide,
          .ek-rp-security {
            display: none;
          }

          .ek-rp-main {
            padding: 18px 20px 24px;
          }
        }

        @media (max-width: 360px) {
          .ek-rp-page {
            padding: 10px;
          }

          .ek-rp-aside {
            padding: 18px 16px;
          }

          .ek-rp-main {
            padding: 16px 16px 22px;
          }
        }
      `}</style>

      <div className="ek-rp-shell">
        <aside className="ek-rp-aside">
          <Link className="ek-rp-brand" to="/">
            Event Karya
          </Link>

          <div>
            <h2>
              {completed ? "You’re ready to return." : "A fresh start, securely."}
            </h2>
            <p>
              {completed
                ? "Sign in with your new password to continue managing your events."
                : "Use your email verification code to set a new password."}
            </p>
          </div>

          <ul className="ek-rp-guide">
            <li>
              <span className="ek-rp-check" aria-hidden="true">✓</span>
              Use the latest reset code from your email.
            </li>
            <li>
              <span className="ek-rp-check" aria-hidden="true">✓</span>
              Choose a password you don’t use elsewhere.
            </li>
            <li>
              <span className="ek-rp-check" aria-hidden="true">✓</span>
              Sign in again after updating your password.
            </li>
          </ul>

          <p className="ek-rp-security">
            Never share your password or verification code.
          </p>
        </aside>

        <section className="ek-rp-main" aria-labelledby="ek-rp-title">
          {completed ? (
            <div className="ek-rp-success">
              <span className="ek-rp-success-icon" aria-hidden="true">
                ✓
              </span>

              <div>
                <h1
                  id="ek-rp-title"
                  ref={successHeading}
                  tabIndex={-1}
                  className="ek-rp-heading"
                >
                  Password updated
                </h1>

                <p className="ek-rp-description" role="status">
                  Your password has been reset successfully. Use your
                  new password to sign in.
                </p>
              </div>

              <Link className="btn btn-primary" to="/login">
                Continue to sign in →
              </Link>
            </div>
          ) : (
            <>
              <Link className="ek-rp-back" to="/login">
                ← Back to sign in
              </Link>

              <p className="ek-rp-step">Step 2 of 2 · Reset password</p>

              <h1 id="ek-rp-title" className="ek-rp-heading">
                Set a new password
              </h1>

              <p className="ek-rp-description">
                Enter your email code and choose your new password.
              </p>

              {message && (
                <p
                  className="alert alert-success ek-rp-alert"
                  role="status"
                >
                  {message}
                </p>
              )}

              {error && (
                <p
                  className="alert alert-error ek-rp-alert"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <form
                className="ek-rp-form"
                onSubmit={handleSubmit}
                aria-busy={busy !== null}
              >
                <div className="ek-rp-field">
                  <label htmlFor="ek-rp-email">Email address *</label>
                  <input
                    ref={emailInput}
                    id="ek-rp-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={254}
                    required
                    value={email}
                    disabled={busy !== null}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setOtp("");
                      clearFeedback();
                    }}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={
                      fieldErrors.email ? "reset-error-email" : undefined
                    }
                  />
                  {fieldError("email")}
                </div>

                <div
                  className="ek-rp-field"
                  role="group"
                  aria-labelledby="ek-rp-code-label"
                >
                  <span id="ek-rp-code-label" className="ek-rp-code-label">
                    {manualCodeMode ? "Verification code *" : "Six-digit code *"}
                  </span>

                  {manualCodeMode ? (
                    <input
                      type="text"
                      name="otp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      aria-labelledby="ek-rp-code-label"
                      aria-invalid={Boolean(fieldErrors.otp || fieldErrors.code)}
                      aria-describedby={
                        fieldErrors.otp || fieldErrors.code
                          ? "reset-error-otp"
                          : undefined
                      }
                      value={otp}
                      maxLength={8}
                      pattern="[0-9]{4,8}"
                      required
                      disabled={busy !== null}
                      onChange={(event) =>
                        setOtp(event.target.value.replace(/\D/g, ""))
                      }
                      placeholder="Enter the code from your email"
                    />
                  ) : (
                    <OtpInputBoxes
                      value={otp}
                      onChange={setOtp}
                      length={6}
                      disabled={busy !== null}
                    />
                  )}

                  {fieldError("otp")}

                  <div className="ek-rp-resend">
                    <span className="ek-rp-hint">
                      {cooldown > 0
                        ? `Resend available in ${timerLabel}`
                        : "Didn’t receive your code?"}
                    </span>

                    <button
                      type="button"
                      className="ek-rp-text-button"
                      disabled={busy !== null || cooldown > 0 || !cleanEmail}
                      onClick={() => void handleResend()}
                    >
                      {busy === "resend" ? "Sending…" : "Resend code"}
                    </button>
                  </div>

                  <button
                    type="button"
                    className="ek-rp-text-button"
                    disabled={busy !== null}
                    onClick={() => {
                      setManualCodeMode((value) => !value);
                      setOtp("");
                      clearFeedback();
                    }}
                  >
                    {manualCodeMode
                      ? "Use six-digit boxes"
                      : "Having trouble? Enter code in one field"}
                  </button>
                </div>

                <div className="ek-rp-field">
                  <label htmlFor="ek-rp-password">New password *</label>

                  <div className="ek-rp-password">
                    <input
                      id="ek-rp-password"
                      name="new_password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      maxLength={128}
                      required
                      value={newPassword}
                      disabled={busy !== null}
                      onChange={(event) => setNewPassword(event.target.value)}
                      placeholder="Choose a strong password"
                      aria-invalid={Boolean(fieldErrors.new_password)}
                      aria-describedby={
                        fieldErrors.new_password
                          ? "reset-error-new_password"
                          : "ek-rp-password-hint"
                      }
                    />

                    <button
                      type="button"
                      className="ek-rp-toggle"
                      disabled={busy !== null}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>

                  <span id="ek-rp-password-hint" className="ek-rp-hint">
                    Aim for at least 8 characters with a mix of letters,
                    numbers and symbols.
                  </span>

                  {newPassword && (
                    <div className="ek-rp-strength">
                      <div className="ek-rp-strength-track" aria-hidden="true">
                        <div
                          className="ek-rp-strength-fill"
                          style={{
                            width: `${strength.width}%`,
                            background: strength.color,
                          }}
                        />
                      </div>
                      <span className="ek-rp-hint">
                        Password strength: {strength.label}
                      </span>
                    </div>
                  )}

                  {fieldError("new_password")}
                </div>

                <div className="ek-rp-field">
                  <label htmlFor="ek-rp-confirm">
                    Confirm new password *
                  </label>

                  <div className="ek-rp-password">
                    <input
                      id="ek-rp-confirm"
                      type={showConfirmation ? "text" : "password"}
                      autoComplete="new-password"
                      maxLength={128}
                      required
                      value={confirmPassword}
                      disabled={busy !== null}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      placeholder="Enter your new password again"
                      aria-invalid={mismatch || Boolean(fieldErrors.confirm_password)}
                      aria-describedby={
                        fieldErrors.confirm_password
                          ? "reset-error-confirm_password"
                          : confirmPassword
                            ? "ek-rp-match"
                            : undefined
                      }
                    />

                    <button
                      type="button"
                      className="ek-rp-toggle"
                      disabled={busy !== null}
                      aria-label={
                        showConfirmation
                          ? "Hide confirmation password"
                          : "Show confirmation password"
                      }
                      aria-pressed={showConfirmation}
                      onClick={() => setShowConfirmation((value) => !value)}
                    >
                      {showConfirmation ? "Hide" : "Show"}
                    </button>
                  </div>

                  {fieldErrors.confirm_password ? (
                    fieldError("confirm_password")
                  ) : confirmPassword ? (
                    <span
                      id="ek-rp-match"
                      className={mismatch ? "ek-rp-error" : "ek-rp-hint"}
                    >
                      {matches ? "Passwords match ✓" : "Passwords do not match yet."}
                    </span>
                  ) : null}
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={busy !== null}
                >
                  {busy === "reset" ? "Updating password…" : "Update password →"}
                </button>
              </form>

              <div className="ek-rp-footer">
                <Link to="/forgot-password">Use a different email</Link>
                <Link to="/login">Back to sign in</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}