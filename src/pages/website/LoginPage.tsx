import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import {
  login,
  registerAccount,
  sendRegistrationOTP,
  verifyRegistrationOTP,
} from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { OtpInputBoxes, Stepper } from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = usePackage();
  const submitting = useRef(false);

  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";
  const [authMode, setAuthMode] = useState<"login" | "register">(initialMode);

  // Real Email + Password Login
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Real 3-Step Email OTP Registration
  const [regStep, setRegStep] = useState<"email" | "verify" | "profile" | "success">("email");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("+91");
  const [regFullName, setRegFullName] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [otpShake, setOtpShake] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);

  const redirectTo = searchParams.get("redirect");

  useEffect(() => {
    if (timerSeconds <= 0) return;
    const t = window.setInterval(() => {
      setTimerSeconds((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [timerSeconds]);

  useEffect(() => {
    if (regStep !== "success") return;
    const t = window.setTimeout(() => {
      navigate(redirectTo || "/package-builder");
    }, 1200);
    return () => window.clearTimeout(t);
  }, [regStep, navigate, redirectTo]);

  async function handlePasswordLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(e.currentTarget);
    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    try {
      const session = await login(
        {
          email: String(fields.get("email") ?? "").trim(),
          password: String(fields.get("password") ?? ""),
        },
        "user",
      );
      setAuthenticatedSession(session);
      showToast("Signed in successfully!", { tone: "success" });
      navigate(
        redirectTo ||
          (session.user.is_supplier ? "/supplier/dashboard" : "/customer/dashboard"),
      );
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(
        err instanceof Error ? err.message : "Invalid email or password.",
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleSendOtp(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();
    if (submitting.current) return;
    const cleanEmail = regEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setError("Enter a valid email address.");
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await sendRegistrationOTP(cleanEmail);
      setTimerSeconds(res.resend_after_seconds ?? 60);
      setOtp("");
      setRegStep("verify");
      showToast(res.message || `6-digit verification code sent to ${res.email}.`, {
        tone: "info",
      });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(
        err instanceof Error ? err.message : "Could not send verification OTP.",
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    if (otp.length !== 6) {
      setOtpShake(true);
      setError("Enter the 6-digit code sent to your email.");
      window.setTimeout(() => setOtpShake(false), 450);
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await verifyRegistrationOTP(regEmail.trim().toLowerCase(), otp);
      setOtpToken(res.otp_token);
      setRegStep("profile");
      showToast("Email verified! Set your password to finish.", { tone: "success" });
    } catch (err) {
      setOtpShake(true);
      window.setTimeout(() => setOtpShake(false), 450);
      setFieldErrors(extractFieldErrors(err));
      setError(
        err instanceof Error ? err.message : "Invalid or expired OTP code.",
      );
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleCompleteRegistration(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    try {
      const cleanEmail = regEmail.trim().toLowerCase();
      await registerAccount({
        email: cleanEmail,
        password: regPassword,
        otp_token: otpToken,
        ...(regFullName.trim() ? { full_name: regFullName.trim() } : {}),
        ...(regPhone.trim() && regPhone.trim() !== "+91"
          ? { phone: regPhone.trim() }
          : {}),
      });
      const session = await login(
        { email: cleanEmail, password: regPassword },
        "user",
      );
      setAuthenticatedSession(session);
      setRegStep("success");
      showToast("Account created!", { tone: "success" });
    } catch (err) {
      const fErr = extractFieldErrors(err);
      setFieldErrors(fErr);
      setError(
        err instanceof Error ? err.message : "Could not complete registration.",
      );
      if (fErr.otp_token) {
        setRegStep("email");
      }
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  const formatTimer = `00:${String(timerSeconds).padStart(2, "0")}`;

  return (
    <div className="container ek-page">
      <div className="ek-split-auth">
      <style>{`
        .ek-split-auth {
          min-height: 38rem;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius-lg);
          overflow: hidden;
          box-shadow: var(--shadow);
        }

        .ek-split-left {
          position: relative;
          background-color: var(--primary);
          background-image:
            linear-gradient(145deg, color-mix(in srgb, var(--primary) 92%, transparent) 0%, color-mix(in srgb, var(--plum) 88%, transparent) 100%),
            url("${import.meta.env.BASE_URL}ek-logo.webp");
          background-size: cover;
          background-position: center;
          color: #ffffff;
          padding: clamp(2rem, 5vw, 3.5rem);
          display: grid;
          align-content: space-between;
          border-right: 1px solid var(--border);
        }

        .ek-split-right {
          display: grid;
          place-items: center;
          padding: clamp(1.25rem, 4vw, 3rem);
          background: var(--surface);
        }

        .ek-auth-card {
          width: min(100%, 440px);
          border: 0;
          box-shadow: none;
          padding: 0;
        }

        @media (max-width: 56rem) {
          .ek-split-auth { grid-template-columns: 1fr; }
          .ek-split-left { display: none; }
        }
      `}</style>

      {/* Left Brand Panel */}
      <aside className="ek-split-left">
        <Link
          to="/"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.75rem",
            textDecoration: "none",
            color: "#fff",
            width: "fit-content",
          }}
        >
          <span
            style={{
              width: "52px",
              height: "40px",
              borderRadius: "12px",
              background: "#f6f4f0",
              overflow: "hidden",
              display: "grid",
              placeItems: "center",
            }}
          >
            <img
              src={`${import.meta.env.BASE_URL}ek-logo.webp`}
              alt="Event Karya"
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "50% 41%",
                transform: "scale(2.45)",
              }}
            />
          </span>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: "1.3rem" }}>
            Event Karya
          </strong>
        </Link>

        <div style={{ display: "grid", gap: "1rem", maxWidth: "34ch" }}>
          <span className="badge badge-gold" style={{ width: "fit-content" }}>
            One Account · Customer &amp; Supplier
          </span>
          <h2 style={{ color: "#ffffff", margin: 0 }}>
            Plan your event package, track requests, and connect with verified suppliers.
          </h2>
          <p style={{ margin: 0, opacity: 0.9 }}>
            Everyone starts with one verified Event Karya account — build event packages as a host, or apply to list your business as a supplier.
          </p>
        </div>

        <span style={{ fontSize: "0.85rem", opacity: 0.85 }}>
          ✓ Email OTP registration · ✓ Encrypted JWT sessions · ✓ Direct phone unlock after connection
        </span>
      </aside>

      {/* Right Auth Card */}
      <div className="ek-split-right">
        <section
          className="card ek-auth-card"
          style={{ display: "grid", gap: "1rem", borderTop: "4px solid var(--primary)" }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.45rem" }}>
            <button
              type="button"
              className={`btn btn-sm ${authMode === "login" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                setAuthMode("login");
                setError("");
                setFieldErrors({});
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`btn btn-sm ${authMode === "register" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => {
                setAuthMode("register");
                setError("");
                setFieldErrors({});
              }}
            >
              Register (OTP)
            </button>
          </div>

          {error && (
            <p className="alert alert-error" role="alert" style={{ margin: 0 }}>
              {error}
            </p>
          )}

          {authMode === "login" ? (
            <form onSubmit={handlePasswordLogin} style={{ display: "grid", gap: "1rem" }}>
              <div>
                <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                  Welcome back
                </h2>
                <p className="text-muted ek-small" style={{ margin: "0.25rem 0 0" }}>
                  Sign in with your registered email &amp; password
                </p>
              </div>

              <div className="field">
                <label htmlFor="pw-email">Email address *</label>
                <input
                  id="pw-email"
                  name="email"
                  type="email"
                  required
                  placeholder="name@example.com"
                />
                {fieldErrors.email && (
                  <span className="field-error">{fieldErrors.email}</span>
                )}
              </div>

              <div className="field">
                <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                  <label htmlFor="pw-pass">Password *</label>
                  <Link to="/forgot-password" className="ek-small" style={{ fontWeight: 600 }}>
                    Forgot password?
                  </Link>
                </div>
                <div style={{ display: "flex", gap: "0.45rem" }}>
                  <input
                    id="pw-pass"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowPassword((v) => !v)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                {isSubmitting ? "Signing in…" : "Log in"}
              </button>

              <div style={{ textAlign: "center", fontSize: "0.88rem" }}>
                Are you a supplier? Sign in first or{" "}
                <Link to="/register" style={{ fontWeight: 700 }}>
                  create an account →
                </Link>
              </div>
            </form>
          ) : (
            <div style={{ display: "grid", gap: "1rem" }}>
              <Stepper
                steps={["Email", "Verify OTP", "Password"]}
                currentStep={
                  regStep === "email" ? 0 : regStep === "verify" ? 1 : 2
                }
              />

              {regStep === "email" && (
                <form onSubmit={(e) => void handleSendOtp(e)} style={{ display: "grid", gap: "1rem" }}>
                  <div>
                    <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                      Create account
                    </h2>
                    <p className="text-muted ek-small" style={{ margin: "0.25rem 0 0" }}>
                      Step 1: Verify your email with a 6-digit OTP code
                    </p>
                  </div>

                  <div className="field">
                    <label htmlFor="otp-reg-email">Email address *</label>
                    <input
                      id="otp-reg-email"
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="ravi@gmail.com"
                    />
                    {fieldErrors.email && (
                      <span className="field-error">{fieldErrors.email}</span>
                    )}
                  </div>

                  <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? "Sending code…" : "Send 6-Digit Email OTP"}
                  </button>
                </form>
              )}

              {regStep === "verify" && (
                <form onSubmit={handleVerifyOtp} style={{ display: "grid", gap: "1rem" }}>
                  <div>
                    <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                      Verify your email
                    </h2>
                    <p className="text-muted ek-small" style={{ margin: "0.25rem 0 0" }}>
                      Enter the 6-digit code sent to <strong>{regEmail}</strong>{" "}
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ minHeight: "1.6rem", padding: "0 0.35rem" }}
                        onClick={() => {
                          setRegStep("email");
                          setError("");
                        }}
                      >
                        Edit email
                      </button>
                    </p>
                  </div>

                  <div className="field">
                    <OtpInputBoxes
                      value={otp}
                      onChange={setOtp}
                      length={6}
                      shake={otpShake}
                      disabled={isSubmitting}
                    />
                    {fieldErrors.otp && (
                      <span className="field-error">{fieldErrors.otp}</span>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={isSubmitting || otp.length !== 6}
                  >
                    {isSubmitting ? "Verifying…" : "Verify OTP"}
                  </button>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span className="text-muted ek-small">
                      {timerSeconds > 0
                        ? `Resend code in ${formatTimer}`
                        : "Didn't receive the code?"}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={timerSeconds > 0 || isSubmitting}
                      onClick={() => void handleSendOtp()}
                    >
                      Resend OTP
                    </button>
                  </div>
                </form>
              )}

              {regStep === "profile" && (
                <form onSubmit={handleCompleteRegistration} style={{ display: "grid", gap: "0.9rem" }}>
                  <div>
                    <span className="badge badge-success" style={{ marginBottom: "0.35rem" }}>
                      ✓ Email Verified
                    </span>
                    <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                      Complete registration
                    </h2>
                  </div>

                  <label className="field">
                    <span>Full Name</span>
                    <input
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Ravi Patil"
                    />
                  </label>

                  <label className="field">
                    <span>Mobile Number (optional)</span>
                    <input
                      type="tel"
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+919876543210"
                    />
                  </label>

                  <label className="field">
                    <span>Password *</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="At least 8 characters"
                    />
                    {fieldErrors.password && (
                      <span className="field-error">{fieldErrors.password}</span>
                    )}
                  </label>

                  <label className="field">
                    <span>Confirm Password *</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                    />
                  </label>

                  <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? "Creating account…" : "Complete Registration"}
                  </button>
                </form>
              )}

              {regStep === "success" && (
                <div style={{ textAlign: "center", paddingBlock: "1.5rem", display: "grid", gap: "0.85rem", justifyItems: "center" }}>
                  <div
                    className="ek-pop-check"
                    style={{
                      width: "4rem",
                      height: "4rem",
                      borderRadius: "999px",
                      background: "var(--success-bg)",
                      color: "var(--success)",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "2rem",
                      fontWeight: 800,
                    }}
                  >
                    ✓
                  </div>
                  <h2 style={{ margin: 0, color: "var(--primary-dark)" }}>
                    Welcome aboard!
                  </h2>
                  <p className="text-muted" style={{ margin: 0 }}>
                    Redirecting you to continue…
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      </div>
    </div>
  );
}
