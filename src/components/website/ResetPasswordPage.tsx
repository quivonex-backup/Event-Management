import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";

import { forgotPassword, resetPassword } from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { OtpInputBoxes, Stepper } from "../ui/PlatformUI";
import { usePackage } from "../../context/PackageContext";

type LocationState = {
  email?: string;
  sentJustNow?: boolean;
};

function getInitialState(state: unknown, searchParams: URLSearchParams): LocationState {
  const fromQuery = searchParams.get("email") ?? "";
  if (typeof state === "object" && state !== null) {
    const record = state as LocationState;
    return {
      email: typeof record.email === "string" && record.email ? record.email : fromQuery,
      sentJustNow: Boolean(record.sentJustNow),
    };
  }
  return { email: fromQuery, sentJustNow: false };
}

function passwordScore(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "var(--border)" };
  let points = 0;
  if (pw.length >= 8) points += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) points += 1;
  if (/\d/.test(pw)) points += 1;
  if (/[^A-Za-z0-9]/.test(pw)) points += 1;
  if (points <= 1) return { score: 25, label: "Weak — use 8+ chars with letters & numbers", color: "var(--error)" };
  if (points === 2) return { score: 55, label: "Fair — add numbers or symbols to strengthen", color: "var(--warn)" };
  if (points === 3) return { score: 80, label: "Good password", color: "var(--info)" };
  return { score: 100, label: "Strong password", color: "var(--success)" };
}

export default function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = usePackage();
  const pending = useRef(false);

  const initial = getInitialState(location.state, searchParams);

  const [email, setEmail] = useState(initial.email ?? "");
  const [otp, setOtp] = useState("");
  const [manualCodeMode, setManualCodeMode] = useState(false);
  const [otpShake, setOtpShake] = useState(false);
  const [sentNoticeEmail, setSentNoticeEmail] = useState(
    initial.sentJustNow ? (initial.email ?? "") : "",
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [resendCooldown, setResendCooldown] = useState(initial.sentJustNow ? 60 : 0);
  const [resending, setResending] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = window.setInterval(() => {
      setResendCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendCooldown]);

  const cleanEmail = email.trim().toLowerCase();
  const cleanOtp = otp.replace(/\s+/g, "").trim();
  const strength = passwordScore(newPassword);
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;
  const passwordMismatch =
    confirmPassword.length > 0 && newPassword !== confirmPassword;

  async function handleResendCode() {
    if (resending || resendCooldown > 0) return;
    if (!cleanEmail) {
      setError("Enter your email address first so we know where to send the code.");
      return;
    }

    setResending(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await forgotPassword(cleanEmail);
      setResendCooldown(60);
      setSentNoticeEmail(cleanEmail);
      showToast(res.message || `New reset code sent to ${cleanEmail}.`, {
        tone: "info",
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not resend reset code.",
      );
    } finally {
      setResending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    setError("");
    setFieldErrors({});

    if (!cleanEmail) {
      setError("Please enter your account email address.");
      return;
    }

    if (cleanOtp.length < 4) {
      setOtpShake(true);
      window.setTimeout(() => setOtpShake(false), 450);
      setError("Please enter the verification code from your email.");
      return;
    }

    if (!newPassword) {
      setError("Please enter your new password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    pending.current = true;
    setIsSubmitting(true);

    try {
      await resetPassword({
        email: cleanEmail,
        otp: cleanOtp,
        new_password: newPassword,
      });

      setCompleted(true);
      showToast("Password updated! You can sign in now.", { tone: "success" });
    } catch (requestError) {
      const fErr = extractFieldErrors(requestError);
      setFieldErrors(fErr);
      if (fErr.otp || fErr.code) {
        setOtpShake(true);
        window.setTimeout(() => setOtpShake(false), 450);
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not reset your password.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="container ek-page" style={{ maxWidth: "62rem" }}>
      <div className="ek-reset-shell">
        <style>{`
          .ek-reset-shell {
            display: grid;
            grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--radius-lg);
            overflow: hidden;
            box-shadow: var(--shadow);
          }
          .ek-reset-aside {
            background: linear-gradient(145deg, var(--primary-dark) 0%, var(--plum-dark) 100%);
            color: #ffffff;
            padding: clamp(1.75rem, 4vw, 2.75rem);
            display: grid;
            align-content: space-between;
            gap: 1.5rem;
          }
          .ek-reset-main {
            padding: clamp(1.4rem, 4vw, 2.5rem);
            display: grid;
            gap: 1.1rem;
            align-content: center;
          }
          .ek-pw-wrap {
            position: relative;
            display: flex;
            align-items: center;
          }
          .ek-pw-wrap input {
            padding-right: 4.25rem !important;
          }
          .ek-pw-toggle {
            position: absolute;
            right: 0.45rem;
            border: 0;
            background: var(--soft);
            color: var(--primary-dark);
            border-radius: 7px;
            padding: 0.28rem 0.55rem;
            font-size: 0.76rem;
            font-weight: 700;
            cursor: pointer;
          }
          .ek-strength-track {
            height: 6px;
            border-radius: 999px;
            background: var(--border);
            overflow: hidden;
            margin-top: 0.35rem;
          }
          .ek-strength-fill {
            height: 100%;
            border-radius: 999px;
            transition: width 200ms ease, background 200ms ease;
          }
          @media (max-width: 54rem) {
            .ek-reset-shell { grid-template-columns: 1fr; }
            .ek-reset-aside { display: none; }
          }
        `}</style>

        <aside className="ek-reset-aside">
          <div style={{ display: "grid", gap: "0.85rem" }}>
            <span className="badge badge-gold" style={{ width: "fit-content" }}>
              Password Reset
            </span>
            <h2 style={{ color: "#ffffff", margin: 0 }}>
              Create a new password for your account
            </h2>
            <p style={{ margin: 0, opacity: 0.9, fontSize: "0.92rem", lineHeight: 1.6 }}>
              Enter the 6-digit code sent to your email and choose a strong new password with at least 8 characters.
            </p>
          </div>
          <div style={{ display: "grid", gap: "0.35rem", fontSize: "0.83rem", opacity: 0.88 }}>
            <span>✓ Use 8+ characters with letters &amp; numbers</span>
            <span>✓ Paste directly into the 6-digit code boxes</span>
          </div>
        </aside>

        <section className="ek-reset-main" aria-labelledby="reset-password-title">
          <Stepper
            steps={["Request Code", "Verify & Reset"]}
            currentStep={completed ? 2 : 1}
          />

          {completed ? (
            <div
              style={{
                textAlign: "center",
                display: "grid",
                gap: "1rem",
                justifyItems: "center",
                paddingBlock: "1.25rem",
              }}
            >
              <div
                style={{
                  width: "3.5rem",
                  height: "3.5rem",
                  borderRadius: "999px",
                  background: "var(--success-bg)",
                  border: "2px solid var(--success)",
                  color: "var(--success)",
                  display: "grid",
                  placeItems: "center",
                  fontSize: "1.6rem",
                  fontWeight: 800,
                }}
                aria-hidden="true"
              >
                ✓
              </div>
              <div>
                <h1 id="reset-password-title" style={{ margin: 0, color: "var(--primary-dark)" }}>
                  Password updated!
                </h1>
                <p className="text-muted ek-small" style={{ margin: "0.35rem 0 0", maxWidth: "36ch" }}>
                  Your Event Karya password has been reset successfully. You can now sign in with your new password.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate("/login")}
              >
                Go to Login →
              </button>
            </div>
          ) : (
            <>
              <div>
                <h1 id="reset-password-title" style={{ margin: 0, color: "var(--primary-dark)" }}>
                  Reset password
                </h1>
                <p className="text-muted ek-small" style={{ margin: "0.3rem 0 0" }}>
                  Enter the verification code from your email and set your new password.
                </p>
              </div>

              {sentNoticeEmail && !error && (
                <div className="alert alert-success" role="status">
                  If <strong>{sentNoticeEmail}</strong> is registered, a verification code has been sent to your email.
                </div>
              )}

              {error && (
                <div className="alert alert-error" role="alert">
                  {error}
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                aria-busy={isSubmitting}
                style={{ display: "grid", gap: "1rem" }}
              >
                <div className="field">
                  <label htmlFor="reset-account-email">Email address</label>
                  <input
                    id="reset-account-email"
                    className="form-control"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      setError("");
                    }}
                    disabled={isSubmitting}
                    required
                  />
                  {fieldErrors.email && (
                    <span className="ek-field-error">{fieldErrors.email}</span>
                  )}
                </div>

                <div className="field">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: "0.4rem",
                    }}
                  >
                    <label>6-digit reset code</label>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ minHeight: "1.8rem", padding: "0 0.4rem", fontSize: "0.8rem" }}
                      disabled={resending || resendCooldown > 0 || !cleanEmail}
                      onClick={() => void handleResendCode()}
                    >
                      {resending
                        ? "Sending…"
                        : resendCooldown > 0
                          ? `Resend in 00:${String(resendCooldown).padStart(2, "0")}`
                          : "Resend code"}
                    </button>
                  </div>
                  {manualCodeMode ? (
                    <input
                      id="reset-code"
                      className="form-control"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Enter verification code"
                      maxLength={12}
                      value={otp}
                      onChange={(event) => {
                        setOtp(event.target.value);
                        setError("");
                      }}
                      disabled={isSubmitting}
                      required
                    />
                  ) : (
                    <OtpInputBoxes
                      value={otp}
                      autoFocus={Boolean(cleanEmail)}
                      onChange={(next) => {
                        setOtp(next);
                        setError("");
                      }}
                      disabled={isSubmitting}
                      shake={otpShake}
                    />
                  )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{
                      justifySelf: "start",
                      minHeight: "1.6rem",
                      padding: 0,
                      fontSize: "0.78rem",
                      color: "var(--muted)",
                    }}
                    onClick={() => {
                      setManualCodeMode((prev) => !prev);
                      setOtp("");
                      setError("");
                    }}
                  >
                    {manualCodeMode
                      ? "Switch back to 6-digit boxes"
                      : "Code not 6 digits? Enter code directly"}
                  </button>
                  {(fieldErrors.otp || fieldErrors.code) && (
                    <span className="ek-field-error">
                      {fieldErrors.otp || fieldErrors.code}
                    </span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="reset-new-password">New password</label>
                  <div className="ek-pw-wrap">
                    <input
                      id="reset-new-password"
                      className="form-control"
                      name="new_password"
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      maxLength={128}
                      value={newPassword}
                      onChange={(event) => {
                        setNewPassword(event.target.value);
                        setError("");
                      }}
                      disabled={isSubmitting}
                      required
                    />
                    <button
                      type="button"
                      className="ek-pw-toggle"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? "Hide password" : "Show password"}
                    >
                      {showNewPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {newPassword && (
                    <div>
                      <div className="ek-strength-track">
                        <div
                          className="ek-strength-fill"
                          style={{
                            width: `${strength.score}%`,
                            background: strength.color,
                          }}
                        />
                      </div>
                      <span
                        className="ek-caption"
                        style={{ color: strength.color, fontWeight: 600 }}
                      >
                        {strength.label}
                      </span>
                    </div>
                  )}
                  {fieldErrors.new_password && (
                    <span className="ek-field-error">{fieldErrors.new_password}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="reset-confirm-password">Confirm new password</label>
                  <div className="ek-pw-wrap">
                    <input
                      id="reset-confirm-password"
                      className="form-control"
                      name="confirm_password"
                      type={showConfirmPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Re-enter your new password"
                      maxLength={128}
                      value={confirmPassword}
                      onChange={(event) => {
                        setConfirmPassword(event.target.value);
                        setError("");
                      }}
                      disabled={isSubmitting}
                      required
                    />
                    <button
                      type="button"
                      className="ek-pw-toggle"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={
                        showConfirmPassword ? "Hide confirmation" : "Show confirmation"
                      }
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {passwordMismatch && (
                    <span className="ek-caption" style={{ color: "var(--error)", fontWeight: 600 }}>
                      Passwords do not match yet.
                    </span>
                  )}
                  {passwordsMatch && (
                    <span className="ek-caption" style={{ color: "var(--success)", fontWeight: 600 }}>
                      Passwords match ✓
                    </span>
                  )}
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Updating password…" : "Update Password"}
                </button>
              </form>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "0.5rem",
                  paddingTop: "0.75rem",
                  borderTop: "1px solid var(--border)",
                  fontSize: "0.86rem",
                }}
              >
                <Link to="/forgot-password">Request another code</Link>
                <Link to="/login">← Back to login</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
