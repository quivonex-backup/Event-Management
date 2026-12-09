import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { forgotPassword } from "../../api/auth";

export default function ForgotPasswordPage() {
  const pending = useRef(false);

  const [email, setEmail] = useState("");
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending.current) return;

    const normalizedEmail = email.trim().toLowerCase();

    pending.current = true;
    setIsSubmitting(true);
    setError("");

    try {
      await forgotPassword(normalizedEmail);
      setSubmittedEmail(normalizedEmail);
    } catch (requestError) {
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
    <div
      className="container"
      style={{
        maxWidth: "32rem",
        paddingBlock: "clamp(2rem, 6vw, 4rem)",
      }}
    >
      <section className="card" aria-labelledby="forgot-password-title">
        <h1
          id="forgot-password-title"
          style={{
            marginTop: 0,
            color: "var(--primary)",
          }}
        >
          Forgot password
        </h1>

        {submittedEmail ? (
          <>
            <p role="status">
              If this email is registered, a reset code has been sent.
            </p>

            <p
              className="text-muted"
              style={{ overflowWrap: "anywhere" }}
            >
              {submittedEmail}
            </p>

            <Link
              className="btn btn-primary"
              to="/reset-password"
              state={{ email: submittedEmail }}
            >
              Enter reset code
            </Link>
          </>
        ) : (
          <>
            <p className="text-muted">
              Enter your account email address to request a reset code.
            </p>

            <form
              onSubmit={handleSubmit}
              aria-busy={isSubmitting}
              style={{
                display: "grid",
                gap: "1.25rem",
                marginTop: "1.5rem",
              }}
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
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              {error && (
                <p role="alert" style={{ margin: 0 }}>
                  {error}
                </p>
              )}

              <button
                className="btn btn-primary"
                type="submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Sending…" : "Send reset code"}
              </button>
            </form>
          </>
        )}

        <p style={{ marginBottom: 0 }}>
          <Link to="/login">Back to login</Link>
        </p>
      </section>
    </div>
  );
}