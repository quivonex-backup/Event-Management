import { useState } from "react";
import { Link } from "react-router-dom";
import { createSupportTicket } from "../../api/platform";
import { useAuth } from "../../context/AuthContext";

const actions = [
  { name: "Activate account", description: "Ask support to restore access to a deactivated account.", request: "Please review my request to reactivate my account." },
  { name: "Deactivate account", description: "Request a temporary pause on access to your account.", request: "Please review my request to temporarily deactivate my account." },
  { name: "Delete account", description: "Request permanent deletion of your account. This may be irreversible.", request: "Please review my request for permanent account deletion." },
];

export default function AccountControls() {
  const { user, portalView } = useAuth();
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState("");
  if (!user) return null;

  async function submit(action: typeof actions[number]) {
    if (busy || sent) return;
    setBusy(true);
    setError("");
    try {
      await createSupportTicket(portalView, {
        category: "ACCOUNT",
        subject: action.name,
        message: action.request,
      });
      setSent(action.name);
      setSelected("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send the request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-panel account-stack">
      <h2>Account access</h2>
      <p className="account-description">Support reviews these requests before changing your account. Changes apply to both customer and supplier access.</p>
      {sent && <div className="alert alert-info" role="status">
        Your request for “{sent}” was sent to support. Your account is unchanged while it’s under review.{" "}
        <Link to={"/" + portalView + "/support"}>View support tickets</Link>
      </div>}
      {actions.map(action => (
        <div key={action.name} className="settings-action">
          <div>
            <strong>{action.name}</strong>
            <p className="account-description">{action.description}</p>
          </div>
          {selected === action.name ? (
            <div className="settings-confirm">
              <p>Send this request for <strong>{user.email}</strong>?</p>
              {error && <p role="alert" className="account-error">{error}</p>}
              <div className="settings-buttons">
                <button className="btn btn-secondary" disabled={busy} onClick={() => setSelected("")}>Cancel</button>
                <button className={action.name === "Delete account" ? "btn btn-danger" : "btn btn-primary"} disabled={busy} onClick={() => void submit(action)}>
                  {busy ? "Sending…" : "Send request"}
                </button>
              </div>
            </div>
          ) : (
            <button className="btn btn-secondary" disabled={busy || !!sent} aria-label={"Request " + action.name}
              onClick={() => { setSelected(action.name); setError(""); }}>Request</button>
          )}
        </div>
      ))}
    </section>
  );
}
