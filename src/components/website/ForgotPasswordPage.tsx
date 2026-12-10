import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { forgotPassword } from "../../api/auth";
import { extractFieldErrors } from "../../api/client";
import { Stepper } from "../ui/PlatformUI";
import { usePackage } from "../../context/PackageContext";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = usePackage();
  const pending = useRef(false);

  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setError("Please enter your registered email address.");
      return;
    }

    pending.current = true;
    setIsSubmitting(true);
    setError("");
    setFieldErrors({});

    try {
      const res = await forgotPassword(normalizedEmail);
      setSubmittedEmail(normalizedEmail);
      showToast(res.message || "Reset code sent to your email.", { tone: "success" });
      navigate(`/reset-password?email=${encodeURIComponent(normalizedEmail)}`, {
        replace: false,
        state: { email: normalizedEmail, sentJustNow: true },
      });
    } catch (requestError) {
      setFieldErrors(extractFieldErrors(requestError));
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not request a reset code.",
      );
    } finally {
      pending.current = false;
      setIsSubmitting(false);
    }
  }

  return (
    <div className="container ek-page" style={{ maxWidth: "60rem" }}>
      <div className="ek-reset-shell">
        <style>{`
          .ek-reset-shell {
            display: grid;
            grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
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
            padding: clamp(1.5rem, 4vw, 2.75rem);
            display: grid;
            gap: 1.15rem;
            align-content: center;
          }
          @media (max-width: 52rem) {
            .ek-reset-shell { grid-template-columns: 1fr; }
            .ek-reset-aside { display: none; }
          }
        `}</style>

        <aside className="ek-reset-aside">
          <div style={{ display: "grid", gap: "0.85rem" }}>
            <span className="badge badge-gold" style={{ width: "fit-content" }}>
              Account Recovery
            </span>
            <h2 style={{ color: "#ffffff", margin: 0 }}>
              Regain access to your Event Karya account
            </h2>
            <p style={{ margin: 0, opacity: 0.9, fontSize: "0.92rem", lineHeight: 1.6 }}>
              We will email a 6-digit verification code so you can safely set a new password in seconds.
            </p>
          </div>
          <span style={{ fontSize: "0.82rem", opacity: 0.85 }}>
            ✓ One-time verification code · ✓ Encrypted password update
          </span>
        </aside>

        <section className="ek-reset-main" aria-labelledby="forgot-password-title">
          <Stepper
            steps={["Request Code", "Verify & Reset"]}
            currentStep={submittedEmail ? 1 : 0}
          />

          <div>
            <h1 id="forgot-password-title" style={{ margin: 0, color: "var(--primary-dark)" }}>
              Forgot password
            </h1>
            <p className="text-muted ek-small" style={{ margin: "0.3rem 0 0" }}>
              {submittedEmail
                ? "Check your inbox (and spam folder) for your 6-digit reset code."
                : "Enter your registered email address to receive a verification code."}
            </p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {submittedEmail ? (
            <div style={{ display: "grid", gap: "1rem" }}>
              <div className="alert alert-success" role="status">
                <strong>Reset code dispatched!</strong>
                <div className="ek-small" style={{ overflowWrap: "anywhere", marginTop: "0.2rem" }}>
                  If <strong>{submittedEmail}</strong> is registered, a verification code has been sent.
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  navigate("/reset-password", {
                    state: { email: submittedEmail, sentJustNow: true },
                  })
                }
              >
                Continue to Enter Reset Code →
              </button>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ justifySelf: "start" }}
                onClick={() => {
                  setSubmittedEmail("");
                  setError("");
                }}
              >
                Use a different email
              </button>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              aria-busy={isSubmitting}
              style={{ display: "grid", gap: "1rem" }}
            >
              <div className="field">
                <label htmlFor="reset-email">Email address</label>
                <input
                  id="reset-email"
                  className="form-control"
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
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

              <button
                className="btn btn-primary"
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Sending code…" : "Send reset code"}
              </button>
            </form>
          )}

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
            <Link to="/reset-password" state={{ email: email.trim().toLowerCase() }}>
              Already have a code? Reset now
            </Link>
            <Link to="/login">← Back to login</Link>
          </div>
        </section>
      </div>
    </div>
  );
}
