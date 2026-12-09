import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";

import { resetPassword } from "../../api/auth";

function getInitialEmail(state: unknown): string {
  if (
    typeof state === "object" &&
    state !== null &&
    "email" in state &&
    typeof state.email === "string"
  ) {
    return state.email;
  }

  return "";
}

export default function ResetPasswordPage() {
  const location = useLocation();
  const pending = useRef(false);

  const [email, setEmail] = useState(() => getInitialEmail(location.state));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (pending.current) return;

    const form = event.currentTarget;
    const fields = new FormData(form);

    const password = String(fields.get("new_password") ?? "");
    const confirmation = String(fields.get("confirm_password") ?? "");

    setError("");

    if (password !== confirmation) {
      setError("The passwords do not match.");
      return;
    }

    pending.current = true;
    setIsSubmitting(true);

    try {
      await resetPassword({
        email,
        otp: String(fields.get("otp") ?? ""),
        new_password: password,
      });

      form.reset();
      setCompleted(true);
    } catch (requestError) {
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
    <div
      className="container"
      style={{
        maxWidth: "32rem",
        paddingBlock: "clamp(2rem, 6vw, 4rem)",
      }}
    >
      <section className="card" aria-labelledby="reset-password-title">
        <h1
          id="reset-password-title"
          style={{
            marginTop: 0,
            color: "var(--primary)",
          }}
        >
          Reset password
        </h1>

        {completed ? (
          <>
            <p role="status">
              Your password has been updated. Log in using your new password.
            </p>

            <Link className="btn btn-primary" to="/login">
              Go to login
            </Link>
          </>
        ) : (
          <>
            <p className="text-muted">
              Enter the code from your email and choose a new password.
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
                <label htmlFor="reset-account-email">Email address</label>

                <input
                  id="reset-account-email"
                  className="form-control"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reset-code">Reset code</label>

                <input
                  id="reset-code"
                  className="form-control"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{4,8}"
                  minLength={4}
                  maxLength={8}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reset-new-password">New password</label>

                <input
                  id="reset-new-password"
                  className="form-control"
                  name="new_password"
                  type="password"
                  autoComplete="new-password"
                  maxLength={128}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="reset-confirm-password">
                  Confirm new password
                </label>

                <input
                  id="reset-confirm-password"
                  className="form-control"
                  name="confirm_password"
                  type="password"
                  autoComplete="new-password"
                  maxLength={128}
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
                {isSubmitting ? "Updating password…" : "Reset password"}
              </button>
            </form>

            <p>
              Need a new code?{" "}
              <Link to="/forgot-password">Request another code</Link>
            </p>

            <Link to="/login">Back to login</Link>
          </>
        )}
      </section>
    </div>
  );
}