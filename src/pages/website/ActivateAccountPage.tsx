import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { activateAccount, sendActivateAccountOtp } from "../../api/platform";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";

type ActivateState = {
  email?: string;
  password?: string;
  message?: string;
  deletion_scheduled_at?: string | null;
};

export default function ActivateAccountPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { setAuthenticatedSession } = useAuth();
  const { showToast } = usePackage();

  const state = (location.state as ActivateState | null) ?? null;
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState(state?.password ?? "");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const rawDeletionAt = state?.deletion_scheduled_at || localStorage.getItem("ek_pending_deletion_at");
  const deletionMs = rawDeletionAt ? Date.parse(rawDeletionAt) : NaN;
  const hasDeletion = !Number.isNaN(deletionMs);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!hasDeletion) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasDeletion]);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const id = window.setInterval(() => setOtpCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [otpCooldown]);

  const remainingMs = hasDeletion ? Math.max(0, deletionMs - nowMs) : 0;
  const remDays = Math.floor(remainingMs / 86400000);
  const remHours = Math.floor((remainingMs % 86400000) / 3600000);
  const remMins = Math.floor((remainingMs % 3600000) / 60000);
  const remSecs = Math.floor((remainingMs % 60000) / 1000);

  async function handleSendOtp() {
    if (!email.trim() || !password) {
      setError("Enter your email and password first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await sendActivateAccountOtp({ email: email.trim(), password });
      setOtpSent(true);
      setOtpCooldown(60);
      showToast("Activation OTP sent to your email.", { tone: "success" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send activation OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyAndActivate() {
    if (!otp.trim()) return;
    setBusy(true);
    setError("");
    try {
      const session = await activateAccount({
        email: email.trim(),
        password,
        otp: otp.trim(),
      });
      localStorage.removeItem("ek_pending_deletion_at");
      setAuthenticatedSession(session);
      showToast(
        hasDeletion ? "Account deletion cancelled and signed in!" : "Account activated and signed in!",
        { tone: "success" },
      );
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid or expired activation OTP.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container ek-page" style={{ display: "grid", placeItems: "center", minHeight: "70vh", paddingBlock: "2.5rem" }}>
      <section className="card" style={{ width: "min(94vw, 30rem)", padding: "1.75rem", borderRadius: "18px", display: "grid", gap: "1rem" }}>
        <div>
          <span className="badge badge-gold" style={{ marginBottom: "0.45rem" }}>
            {hasDeletion ? "Pending Deletion" : "Account Deactivated"}
          </span>
          <h1 style={{ margin: 0, fontSize: "1.45rem" }}>
            {hasDeletion ? "Cancel Account Deletion" : "Activate Your Account"}
          </h1>
        </div>

        <div
          className="alert alert-info"
          role="status"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.75rem",
            flexWrap: "wrap",
            margin: 0,
          }}
        >
          <div style={{ display: "grid", gap: "0.35rem", flex: 1 }}>
            <span>
              {state?.message || "Your account is deactivated. If you want to activate it, click on the Activate button."}
            </span>
            {hasDeletion && (
              <strong>
                Time remaining: {remDays}d {remHours}h {remMins}m {remSecs}s
              </strong>
            )}
          </div>
          {!otpSent && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              style={{ whiteSpace: "nowrap" }}
              disabled={busy}
              onClick={() => void handleSendOtp()}
            >
              {busy ? "Sending OTP…" : hasDeletion ? "Cancel Deletion & Activate" : "Activate Account"}
            </button>
          )}
        </div>

        {(!state?.email || !state?.password) && (
          <div style={{ display: "grid", gap: "0.75rem" }}>
            <label className="field">
              <span>Email *</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <label className="field">
              <span>Password *</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" />
            </label>
          </div>
        )}

        {otpSent && (
          <label className="field">
            <span>Email OTP *</span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="Enter 6-digit activation OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
          </label>
        )}

        {error && <p className="alert alert-error" role="alert" style={{ margin: 0 }}>{error}</p>}

        {otpSent && (
          <div style={{ display: "grid", gap: "0.5rem" }}>
            <button type="button" className="btn btn-primary" disabled={busy || !otp.trim()} onClick={() => void handleVerifyAndActivate()}>
              {busy ? "Verifying…" : hasDeletion ? "Verify OTP & Cancel Deletion" : "Verify OTP & Activate"}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy || otpCooldown > 0} onClick={() => void handleSendOtp()}>
              {otpCooldown > 0 ? `Resend OTP (${otpCooldown}s)` : "Resend OTP"}
            </button>
          </div>
        )}

        <div style={{ textAlign: "center" }}>
          <Link to="/login" className="ek-small">← Back to Sign in</Link>
        </div>
      </section>
    </div>
  );
}
