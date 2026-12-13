import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import {
  login,
  registerAccount,
  sendRegistrationOTP,
  verifyRegistrationOTP,
} from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { OtpInputBoxes } from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type Step = "email" | "otp" | "details" | "complete";

function getSafeRedirect(value: string | null): string | null {
  if (!value) return null;

  try {
    const url = new URL(value, window.location.origin);

    if (url.origin !== window.location.origin ||
        /^\/(?:login|register|forgot-password|reset-password)(?:\/|$)/i.test(url.pathname)) return null;

    const blocked = [
      "/login",
      "/register",
      "/verify-email",
      "/forgot-password",
      "/reset-password",
      "/admin",
    ];

    if (
      blocked.some(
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

const stepContent = {
  email: {
    title: "Create your account",
    description: "Start with your email. We’ll send you a verification code.",
    note: "Use an email address you can access.",
  },
  otp: {
    title: "Check your inbox",
    description: "Enter the six-digit code to verify your email address.",
    note: "Can’t find the code? Check your spam folder before resending.",
  },
  details: {
    title: "A few final details",
    description: "Set up your profile and choose a secure password.",
    note: "Keep your password and verification code private.",
  },
  complete: {
    title: "You’re ready to get started",
    description: "Choose what you would like to do next.",
    note: "One account lets you plan events and apply to offer services.",
  },
};

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const { user, loading, portalView, setAuthenticatedSession } = useAuth();
  const { showToast } = usePackage();

  const pending = useRef(false);
  const [step, setStep] = useState<Step>("email");

  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [otpTokenExpires, setOtpTokenExpires] = useState(0);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [resendAt, setResendAt] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [accountCreated, setAccountCreated] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  const redirectTo = getSafeRedirect(searchParams.get("redirect"));
  const loginPath = redirectTo
    ? `/login?redirect=${encodeURIComponent(redirectTo)}`
    : "/login";

  const content = stepContent[step];
  const currentStep = step === "email" ? 0 : step === "otp" ? 1 : 2;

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
    document.getElementById("registration-heading")?.focus();
  }, [step]);

  function clearFeedback() {
    setError("");
    setFieldErrors({});
    setMessage("");
  }

  async function handleSendOtp() {
    if (pending.current || Date.now() < resendAt) return;

    pending.current = true;
    setIsSubmitting(true);
    clearFeedback();

    try {
      const result = await sendRegistrationOTP(email.trim());
      const delay =
        typeof result.resend_after_seconds === "number" &&
        Number.isFinite(result.resend_after_seconds)
          ? Math.max(0, result.resend_after_seconds)
          : 60;

      setEmail(email.trim());
      setResendAt(Date.now() + delay * 1000);
      setCooldown(delay);
      setOtp("");
      setOtpToken("");
      setMessage(result.message || `Code sent to ${email.trim()}.`);
      setStep("otp");
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not send the verification code. Please try again.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the complete six-digit verification code.");
      return;
    }

    pending.current = true;
    setIsSubmitting(true);
    clearFeedback();

    try {
      const result = await verifyRegistrationOTP(email.trim(), otp);

      if (!result.otp_token) {
        throw new Error("Verification could not be completed. Please retry.");
      }

      setOtpToken(result.otp_token);
      setOtpTokenExpires(Date.parse(result.otp_token_expires_at));
      setMessage("Email verified. Complete your account details below.");
      setStep("details");
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "The code is invalid or expired. Please try again.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || accountCreated) return;

    clearFeedback();

    if (!otpToken || (otpTokenExpires > 0 && Date.now() >= otpTokenExpires)) {
      setOtpToken("");
      setOtp("");
      setError("Email verification expired. Request a new code to finish registering.");
      setStep("email");
      return;
    }

    if (password !== confirmPassword) {
      setFieldErrors({
        confirm_password: "Passwords do not match.",
      });
      return;
    }

    pending.current = true;
    setIsSubmitting(true);

    let created = false;

    try {
      await registerAccount({
        email: email.trim(),
        password,
        otp_token: otpToken,
        ...(fullName.trim() ? { full_name: fullName.trim() } : {}),
        ...(phone.trim() && phone.trim() !== "+91"
          ? { phone: phone.trim() }
          : {}),
      });

      created = true;
      setAccountCreated(true);

      const session = await login(
        { email: email.trim(), password },
        "user",
      );

      setAuthenticatedSession(session);
      setPassword("");
      setConfirmPassword("");
      setStep("complete");

      showToast("Your account is ready.", {
        tone: "success",
      });
    } catch (requestError) {
      if (created) {
        setPassword("");
        setConfirmPassword("");
        setError(
          "Your account was created, but automatic sign-in did not complete. Log in to continue.",
        );
      } else {
        const errors = extractFieldErrors(requestError);
        setFieldErrors(errors);
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Could not create your account. Please try again.",
        );

        if (errors.otp_token) {
          setOtp("");
          setOtpToken("");
          setStep("email");
        }
      }
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  function renderFieldError(name: string) {
    return fieldErrors[name] ? (
      <span id={`reg-error-${name}`} className="reg-field-error">
        {fieldErrors[name]}
      </span>
    ) : null;
  }

  if (loading) return <div className="container ek-page" role="status">Checking your account...</div>;
  if (user && step !== "complete") {
    return <Navigate to={redirectTo ?? (portalView === "supplier" ? "/supplier/dashboard" : "/customer/dashboard")} replace />;
  }

  return (
    <main className="registration-page">
      <style>{`
        .registration-page {
          padding: clamp(16px, 4vw, 48px);
          background: var(--background);
          color: var(--text);
        }

        .registration-shell {
          display: grid;
          grid-template-columns: minmax(0, .85fr) minmax(0, 1.15fr);
          width: 100%;
          max-width: 960px;
          margin-inline: auto;
          overflow: hidden;
          border: 1px solid var(--border);
          border-radius: 20px;
          background: var(--surface);
          box-shadow: 0 12px 36px rgb(0 0 0 / 5%);
        }

        .registration-intro {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 24px;
          min-width: 0;
          padding: clamp(24px, 3vw, 40px);
          background: var(--primary);
          color: var(--on-primary, #fff);
        }

        .registration-eyebrow {
          margin: 0;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: .1em;
          text-transform: uppercase;
        }

        .registration-intro h2 {
          margin: 10px 0 12px;
          font-size: clamp(23px, 2.4vw, 32px);
          line-height: 1.25;
          color: inherit;
        }

        .registration-intro p {
          line-height: 1.65;
        }

        .registration-intro-copy {
          margin: 0;
          font-size: 14px;
          opacity: .9;
        }

        .registration-benefits {
          display: grid;
          gap: 18px;
          padding: 20px 0;
          border-block: 1px solid rgb(255 255 255 / 22%);
        }

        .registration-benefit {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }

        .registration-benefit-icon {
          display: grid;
          place-items: center;
          flex: 0 0 30px;
          height: 30px;
          border-radius: 9px;
          background: rgb(255 255 255 / 13%);
          font-size: 14px;
          font-weight: 700;
        }

        .registration-benefit strong {
          display: block;
          margin-bottom: 4px;
          font-size: 14px;
        }

        .registration-benefit p {
          margin: 0;
          font-size: 13px;
          opacity: .85;
        }

        .registration-note {
          margin: 0;
          font-size: 12px;
          opacity: .85;
        }

        .registration-main {
          min-width: 0;
          padding: clamp(22px, 3vw, 36px);
        }

        .registration-progress {
          display: flex;
          gap: 10px;
          padding: 0;
          margin: 0 0 24px;
          list-style: none;
        }

        .registration-progress li {
          display: flex;
          flex: 1;
          align-items: center;
          gap: 7px;
          min-width: 0;
          font-size: 12px;
          color: var(--muted);
        }

        .registration-progress-number {
          display: grid;
          place-items: center;
          flex: 0 0 27px;
          height: 27px;
          border-radius: 50%;
          border: 1px solid var(--border);
          font-weight: 700;
        }

        .registration-progress li[aria-current="step"] {
          color: var(--primary);
          font-weight: 700;
        }

        .registration-progress li[aria-current="step"]
        .registration-progress-number {
          background: var(--primary);
          color: var(--on-primary, #fff);
          border-color: var(--primary);
        }

        .registration-heading {
          margin: 0;
          color: var(--text);
          font-size: clamp(21px, 2vw, 26px);
          line-height: 1.3;
          outline: none;
        }

        .registration-description {
          margin: 8px 0 20px;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.6;
        }

        .registration-form {
          display: grid;
          gap: 16px;
        }

        .registration-form fieldset {
          display: grid;
          gap: 16px;
          min-width: 0;
          padding: 0;
          margin: 0;
          border: 0;
        }

        .registration-field {
          display: grid;
          gap: 7px;
          min-width: 0;
        }

        .registration-field label {
          font-size: 13px;
          font-weight: 600;
        }

        .registration-field input {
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

        .registration-field input:focus-visible,
        .registration-page button:focus-visible,
        .registration-page a:focus-visible {
          outline: 2px solid var(--primary);
          outline-offset: 3px;
        }

        .registration-field input[aria-invalid="true"] {
          border-color: var(--error, #b42318);
        }

        .registration-password {
          position: relative;
        }

        .registration-password input {
          padding-right: 68px;
        }

        .registration-password button {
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

        .registration-hint {
          color: var(--muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .reg-field-error {
          color: var(--error, #b42318);
          font-size: 12px;
          line-height: 1.5;
        }

        .registration-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .registration-page .btn {
          min-height: 46px;
          box-sizing: border-box;
          justify-content: center;
          padding: 10px 16px;
          border-radius: 9px;
          font-size: 14px;
          text-align: center;
          white-space: normal;
        }

        .registration-page button:disabled {
          cursor: not-allowed;
          opacity: .65;
        }

        .registration-page .alert {
          margin: 0 0 16px;
          font-size: 13px;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }

        .registration-email {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 10px 12px;
          border: 1px solid var(--border);
          border-radius: 9px;
          margin-bottom: 16px;
          font-size: 13px;
        }

        .registration-email span {
          min-width: 0;
          overflow-wrap: anywhere;
        }

        .registration-success {
          display: grid;
          gap: 10px;
        }

        .registration-choice {
          display: grid;
          gap: 5px;
          min-height: 48px;
          padding: 14px;
          border: 1px solid var(--border);
          border-radius: 10px;
          color: var(--text);
          text-decoration: none;
          transition: border-color .15s ease;
        }

        .registration-choice strong {
          color: var(--primary);
          font-size: 14px;
        }

        .registration-choice span {
          color: var(--muted);
          font-size: 13px;
          line-height: 1.5;
        }

        .registration-footer {
          margin: 22px 0 0;
          padding-top: 18px;
          border-top: 1px solid var(--border);
          color: var(--muted);
          font-size: 13px;
          line-height: 1.7;
        }

        .registration-footer a {
          color: var(--primary);
          font-weight: 700;
        }

        .registration-otp {
          min-width: 0;
        }

        .registration-otp input {
          min-width: 0;
          max-width: 100%;
        }

        @media (hover: hover) {
          .registration-choice:hover {
            border-color: var(--primary);
          }

          .registration-password button:hover {
            text-decoration: underline;
          }
        }

        @media (max-width: 700px) {
          .registration-shell {
            grid-template-columns: minmax(0, 1fr);
            max-width: 480px;
            border-radius: 16px;
          }

          .registration-intro {
            padding: 20px;
            gap: 0;
          }

          .registration-intro h2 {
            margin: 8px 0;
            font-size: 22px;
          }

          .registration-intro-copy {
            font-size: 13px;
          }

          .registration-benefits,
          .registration-note {
            display: none;
          }

          .registration-main {
            padding: 22px 18px;
          }

          .registration-progress {
            gap: 7px;
            margin-bottom: 20px;
          }

          .registration-progress li {
            font-size: 11px;
          }
        }

        @media (max-width: 360px) {
          .registration-page {
            padding: 10px;
          }

          .registration-main {
            padding: 20px 14px;
          }

          .registration-progress li {
            flex-direction: column;
            align-items: flex-start;
          }

          .registration-actions > .btn {
            flex: 1 1 100%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .registration-choice {
            transition: none;
          }
        }
      `}</style>

      <section
        className="registration-shell"
        aria-labelledby="registration-heading"
      >
        <aside className="registration-intro">
          <div>
            <p className="registration-eyebrow">Event Karya</p>
            <h2>Great events start with a simple plan.</h2>
            <p className="registration-intro-copy">
              Find services, organise your requirements and track your event
              requests in one place.
            </p>
          </div>

          <div className="registration-benefits">
            <div className="registration-benefit">
              <span className="registration-benefit-icon" aria-hidden="true">
                1
              </span>
              <div>
                <strong>Explore your options</strong>
                <p>Browse services for your location and event.</p>
              </div>
            </div>

            <div className="registration-benefit">
              <span className="registration-benefit-icon" aria-hidden="true">
                2
              </span>
              <div>
                <strong>Build your event plan</strong>
                <p>Shortlist services and submit your requirements.</p>
              </div>
            </div>

            <div className="registration-benefit">
              <span className="registration-benefit-icon" aria-hidden="true">
                3
              </span>
              <div>
                <strong>Grow your business</strong>
                <p>Apply to become a supplier using the same account.</p>
              </div>
            </div>
          </div>

          <p className="registration-note">{content.note}</p>
        </aside>

        <div className="registration-main">
          {step !== "complete" && (
            <ol
              className="registration-progress"
              aria-label="Registration progress"
            >
              {["Contact", "Verify email", "Your details"].map(
                (label, index) => (
                  <li
                    key={label}
                    aria-current={currentStep === index ? "step" : undefined}
                  >
                    <span className="registration-progress-number">
                      {currentStep > index ? "✓" : index + 1}
                    </span>
                    <span>{label}</span>
                  </li>
                ),
              )}
            </ol>
          )}

          <h1
            id="registration-heading"
            className="registration-heading"
            tabIndex={-1}
          >
            {content.title}
          </h1>

          <p className="registration-description">{content.description}</p>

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

          {accountCreated && step !== "complete" ? (
            <Link className="btn btn-primary" to={loginPath}>
              Continue to login
            </Link>
          ) : step === "email" ? (
            <form
              className="registration-form"
              aria-busy={isSubmitting}
              onSubmit={(event) => {
                event.preventDefault();
                void handleSendOtp();
              }}
            >
              <fieldset disabled={isSubmitting}>
                <div className="registration-field">
                  <label htmlFor="reg-email">Email address *</label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={
                      fieldErrors.email ? "reg-error-email" : undefined
                    }
                  />
                  {renderFieldError("email")}
                </div>

                <div className="registration-field">
                  <label htmlFor="reg-phone">Mobile number (optional)</label>
                  <input
                    id="reg-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+919876543210"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={
                      fieldErrors.phone ? "reg-error-phone" : "reg-phone-hint"
                    }
                  />
                  <span id="reg-phone-hint" className="registration-hint">
                    Include your country code.
                  </span>
                  {renderFieldError("phone")}
                </div>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSubmitting || cooldown > 0}
                >
                  {isSubmitting
                    ? "Sending code…"
                    : cooldown > 0
                      ? `Send code in ${cooldown}s`
                      : "Send verification code"}
                </button>
              </fieldset>
            </form>
          ) : step === "otp" ? (
            <form
              className="registration-form"
              onSubmit={handleVerifyOtp}
              aria-busy={isSubmitting}
            >
              <div className="registration-email">
                <span>{email}</span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  disabled={isSubmitting}
                  onClick={() => {
                    clearFeedback();
                    setOtp("");
                    setOtpToken("");
                    setStep("email");
                  }}
                >
                  Change email
                </button>
              </div>

              <div
                className="registration-field registration-otp"
                role="group"
                aria-labelledby="registration-otp-label"
              >
                <span id="registration-otp-label">
                  Six-digit verification code
                </span>
                <OtpInputBoxes
                  value={otp}
                  onChange={setOtp}
                  length={6}
                  disabled={isSubmitting}
                />
                {renderFieldError("otp")}
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting || !/^\d{6}$/.test(otp)}
              >
                {isSubmitting ? "Please wait…" : "Verify email"}
              </button>

              <div className="registration-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={isSubmitting || cooldown > 0}
                  onClick={() => void handleSendOtp()}
                >
                  {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                </button>
              </div>

              <span className="registration-hint">
                This countdown controls resending, not code expiry.
              </span>
            </form>
          ) : step === "details" ? (
            <form
              className="registration-form"
              onSubmit={handleRegister}
              aria-busy={isSubmitting}
            >
              <div className="registration-email">
                <span>{email}</span>
                <strong>Email verified ✓</strong>
              </div>

              <fieldset disabled={isSubmitting}>
                <div className="registration-field">
                  <label htmlFor="reg-fullname">Full name (optional)</label>
                  <input
                    id="reg-fullname"
                    type="text"
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Your full name"
                    aria-invalid={Boolean(fieldErrors.full_name)}
                    aria-describedby={
                      fieldErrors.full_name
                        ? "reg-error-full_name"
                        : undefined
                    }
                  />
                  {renderFieldError("full_name")}
                </div>

                <div className="registration-field">
                  <label htmlFor="reg-details-phone">
                    Mobile number (optional)
                  </label>
                  <input
                    id="reg-details-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+919876543210"
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={
                      fieldErrors.phone ? "reg-error-phone" : undefined
                    }
                  />
                  {renderFieldError("phone")}
                </div>

                <div className="registration-field">
                  <label htmlFor="reg-password">Password *</label>
                  <div className="registration-password">
                    <input
                      id="reg-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder="At least 8 characters"
                      aria-invalid={Boolean(fieldErrors.password)}
                      aria-describedby={
                        fieldErrors.password
                          ? "reg-error-password"
                          : "reg-password-hint"
                      }
                    />
                    <button
                      type="button"
                      aria-label={
                        showPassword ? "Hide passwords" : "Show passwords"
                      }
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((value) => !value)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <span id="reg-password-hint" className="registration-hint">
                    Use a strong password you don’t use elsewhere.
                  </span>
                  {renderFieldError("password")}
                </div>

                <div className="registration-field">
                  <label htmlFor="reg-confirm">Confirm password *</label>
                  <input
                    id="reg-confirm"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(event) =>
                      setConfirmPassword(event.target.value)
                    }
                    placeholder="Enter your password again"
                    aria-invalid={Boolean(fieldErrors.confirm_password)}
                    aria-describedby={
                      fieldErrors.confirm_password
                        ? "reg-error-confirm_password"
                        : undefined
                    }
                  />
                  {renderFieldError("confirm_password")}
                </div>

                <button type="submit" className="btn btn-primary">
                  {isSubmitting ? "Creating account…" : "Create account"}
                </button>
              </fieldset>
            </form>
          ) : (
            <div className="registration-success">
              {redirectTo && (
                <Link className="btn btn-primary" to={redirectTo}>
                  Continue where you left off →
                </Link>
              )}

              <Link
                className={redirectTo ? "registration-choice" : "btn btn-primary"}
                to="/package-builder"
              >
                {redirectTo ? (
                  <>
                    <strong>Plan my event →</strong>
                    <span>Build a package and submit your requirements.</span>
                  </>
                ) : (
                  "Plan my event →"
                )}
              </Link>

              <Link className="registration-choice" to="/services">
                <strong>Browse services →</strong>
                <span>Explore options before creating your event plan.</span>
              </Link>

              <Link className="registration-choice" to="/customer/dashboard">
                <strong>Open my dashboard →</strong>
                <span>
                  Track your requests and access your account options.
                </span>
              </Link>

              <p className="registration-hint">
                Want to offer services? Use the supplier application option
                in your account. Supplier approval is required.
              </p>
            </div>
          )}

          {step !== "complete" && (
            <p className="registration-footer">
              Review our <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</Link> and{" "}
              <Link to="/terms-and-conditions" target="_blank" rel="noopener noreferrer">Terms and Conditions</Link> before registering.
              <br />
              Already have an account? <Link to={loginPath}>Log in</Link>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
