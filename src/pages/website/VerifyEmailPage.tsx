import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { sendRegistrationOTP, verifyRegistrationOTP } from "../../api/auth";

export default function VerifyEmailPage() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"send" | "verify" | "done">("send");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);

    try {
      if (step === "send") {
        const res = await sendRegistrationOTP(email);
        setMessage(res.message || "Verification code sent to your email.");
        setStep("verify");
      } else if (step === "verify") {
        await verifyRegistrationOTP(email, otp);
        setMessage("Your email has been verified.");
        setStep("done");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not verify email.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="container"
      style={{ maxWidth: "32rem", paddingBlock: "clamp(2rem, 6vw, 4rem)" }}
    >
      <section className="card" style={{ borderTop: "4px solid var(--primary)" }}>
        <h1 style={{ marginTop: 0, color: "var(--primary)" }}>
          Verify your email
        </h1>

        {step === "done" ? (
          <div style={{ display: "grid", gap: "1rem" }}>
            <p className="alert alert-success" role="status" style={{ margin: 0 }}>
              {message}
            </p>
            <Link className="btn btn-primary" to="/login">
              Proceed to login
            </Link>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: "grid", gap: "1.1rem" }}
          >
            {message && (
              <p className="alert alert-success" role="status" style={{ margin: 0 }}>
                {message}
              </p>
            )}

            <div className="field">
              <label htmlFor="verify-email">Email address</label>
              <input
                id="verify-email"
                className="form-control"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy || step === "verify"}
                required
              />
            </div>

            {step === "verify" && (
              <div className="field">
                <label htmlFor="verify-otp">Verification code</label>
                <input
                  id="verify-otp"
                  className="form-control"
                  type="text"
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  disabled={busy}
                  required
                />
              </div>
            )}

            {error && (
              <p className="alert alert-error" role="alert" style={{ margin: 0 }}>
                {error}
              </p>
            )}

            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy
                ? "Please wait…"
                : step === "send"
                  ? "Send code"
                  : "Verify email"}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
