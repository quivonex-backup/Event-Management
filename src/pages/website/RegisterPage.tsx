import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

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

export default function RegisterPage() {
  const navigate = useNavigate();
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = usePackage();
  const pending = useRef(false);

  const [step, setStep] = useState<"email" | "otp" | "details" | "complete">(
    "email",
  );
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+91");
  const [otp, setOtp] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [cooldown, setCooldown] = useState(0);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  async function handleSendOtp() {
    if (pending.current) return;
    pending.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    setMessage("");

    try {
      const res = await sendRegistrationOTP(email);
      setCooldown(res.resend_after_seconds ?? 60);
      setMessage(res.message || `6-digit code sent to ${res.email}.`);
      setStep("otp");
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(
        err instanceof Error
          ? err.message
          : "Could not send verification code.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleVerifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    if (otp.length !== 6) {
      setError("Enter all 6 digits of your verification code.");
      return;
    }

    pending.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    setMessage("");

    try {
      const res = await verifyRegistrationOTP(email, otp);
      setOtpToken(res.otp_token);
      setMessage("Verification successful! Complete your account details.");
      setStep("details");
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(
        err instanceof Error ? err.message : "Invalid or expired OTP code.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    pending.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});
    setMessage("");

    try {
      await registerAccount({
        email,
        password,
        otp_token: otpToken,
        ...(fullName.trim() ? { full_name: fullName.trim() } : {}),
        ...(phone.trim() && phone.trim() !== "+91" ? { phone: phone.trim() } : {}),
      });

      const session = await login({ email, password }, "user");
      setAuthenticatedSession(session);
      setStep("complete");
      showToast("Account created! Start building your Event Package.", {
        tone: "success",
      });
      navigate("/package-builder");
    } catch (err) {
      const fErr = extractFieldErrors(err);
      setFieldErrors(fErr);
      setError(
        err instanceof Error ? err.message : "Could not create account.",
      );
      if (fErr.otp_token) {
        setStep("email");
      }
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  const currentStepIdx =
    step === "email" ? 0 : step === "otp" ? 1 : 2;

  return (
    <div className="container ek-page" style={{ maxWidth: "36rem" }}>
      <section
        className="card"
        style={{ borderTop: "4px solid var(--primary)", display: "grid", gap: "1.1rem" }}
      >
        <div>
          <span className="badge badge-gold" style={{ marginBottom: "0.45rem" }}>
            One Unified Account
          </span>
          <h1 style={{ margin: 0, color: "var(--primary)" }}>
            Create your Event Karya account
          </h1>
          <p className="text-muted" style={{ margin: "0.35rem 0 0" }}>
            Build event packages as a host or apply to verify as a supplier.
          </p>
        </div>

        <Stepper
          steps={["Contact", "Verify 6-digit OTP", "Profile & Password"]}
          currentStep={currentStepIdx}
        />

        {message && (
          <p className="alert alert-success" role="status" style={{ margin: 0 }}>
            {message}
          </p>
        )}
        {error && (
          <p className="alert alert-error" role="alert" style={{ margin: 0 }}>
            {error}
          </p>
        )}

        {step === "email" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendOtp();
            }}
            style={{ display: "grid", gap: "1rem" }}
          >
            <div className="field">
              <label htmlFor="reg-email">Email address *</label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ravi@gmail.com"
              />
              {fieldErrors.email && (
                <span className="field-error">{fieldErrors.email}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="reg-phone-step1">Mobile number</label>
              <input
                id="reg-phone-step1"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919876543210"
              />
              <span className="field-hint">
                Used for quote alerts and supplier call connections
              </span>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Sending code…" : "Send 6-Digit Verification OTP"}
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={handleVerifyOtp} style={{ display: "grid", gap: "1rem" }}>
            <div className="field">
              <label>Enter the 6-digit OTP sent to {email}</label>
              <OtpInputBoxes
                value={otp}
                onChange={setOtp}
                length={6}
                disabled={isSubmitting}
              />
              {fieldErrors.otp && (
                <span className="field-error">{fieldErrors.otp}</span>
              )}
            </div>

            <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isSubmitting || otp.length !== 6}
              >
                {isSubmitting ? "Verifying…" : "Verify 6-Digit OTP"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={isSubmitting || cooldown > 0}
                onClick={() => void handleSendOtp()}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  setStep("email");
                  setError("");
                }}
              >
                Change email
              </button>
            </div>
          </form>
        )}

        {step === "details" && (
          <form onSubmit={handleRegister} style={{ display: "grid", gap: "1rem" }}>
            <div className="field">
              <label htmlFor="reg-fullname">Full name</label>
              <input
                id="reg-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ravi Patil"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-pass">Password *</label>
              <input
                id="reg-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
              />
              {fieldErrors.password && (
                <span className="field-error">{fieldErrors.password}</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="reg-confirm">Confirm password *</label>
              <input
                id="reg-confirm"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Creating account…" : "Complete Sign Up"}
            </button>
          </form>
        )}

        {step === "complete" && (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <p className="alert alert-success">
              Account created and signed in!
            </p>
            <Link className="btn btn-primary" to="/package-builder">
              Launch Event Package Builder →
            </Link>
          </div>
        )}

        <p className="text-muted" style={{ margin: 0, fontSize: "0.9rem" }}>
          Already have an account?{" "}
          <Link to="/login" style={{ fontWeight: 700 }}>
            Log in with OTP or password
          </Link>
        </p>
      </section>
    </div>
  );
}
