import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createSupportTicket, type TicketCategory } from "../../api/platform";
import { useAuth } from "../../context/AuthContext";
import "./contact.css";

const email = "support@eventkarya.in";

export default function ContactPage() {
  const { user, portalView } = useAuth();
  const scope = portalView === "supplier" && (user?.is_supplier || user?.role?.toUpperCase() === "SUPPLIER")
    ? "supplier" : "customer";
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const subject = String(data.get("subject")).trim();
    const message = String(data.get("message")).trim();
    const category = data.get("category") as TicketCategory;
    setError("");
    if (!subject || !message) {
      setError("Please enter a subject and a message.");
      return;
    }
    if (!user) {
      window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      setDraft(true);
      return;
    }
    setBusy(true);
    try {
      await createSupportTicket(scope, { subject, category, message });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your message. Try again or email us.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="container ek-page contact-page">
      <div>
        <span className="badge">Event Karya support</span>
        <h1>Contact us</h1>
        <p>Need help choosing a supplier or managing a booking? Tell us where you’re stuck.</p>
        <div className="contact-links">
          <a href={`mailto:${email}`}>Email us <strong>{email}</strong></a>
          <a href="tel:+912048509900">Call us <strong>+91 20 4850 9900</strong></a>
          {user && <Link to={`/${scope}/support`}>Track your support tickets →</Link>}
        </div>
        <details>
          <summary>How do I compare photographers?</summary>
          <p>Add two or more photography listings to your package. In the package summary, select Compare to review prices and ratings and keep your favourite.</p>
          <Link to="/services">Find suppliers →</Link>
        </details>
      </div>
      <div className="card contact-form">
        {sent ? <div role="status">
          <h2>Message sent</h2>
          <p>Follow the conversation in <Link to={`/${scope}/support`}>your support tickets</Link>.</p>
          <button className="btn btn-secondary" onClick={() => setSent(false)}>New message</button>
        </div> : <form onSubmit={submit}>
          <h2>How can we help?</h2>
          {user && <label className="field">Topic
            <select name="category" defaultValue="REQUEST">
              <option value="REQUEST">Event planning or booking</option>
              <option value="LISTING">Supplier listing</option>
              <option value="PAYMENT">Payment</option>
              <option value="ACCOUNT">Account</option>
              <option value="OTHER">Something else</option>
            </select>
          </label>}
          <label className="field">Subject
            <input required name="subject" maxLength={120} placeholder="What do you need help with?" />
          </label>
          <label className="field">Message
            <textarea required name="message" rows={6} maxLength={user ? 3000 : 800} placeholder="Include your event date, city or booking reference if relevant." />
          </label>
          {!user && <small>Send from your email app or <Link to="/login">sign in</Link> to create a support ticket.</small>}
          {error && <p role="alert">{error}</p>}
          {draft && !user && <small role="status">Finish sending in your email app. If it didn’t open, copy your message to {email}.</small>}
          <button disabled={busy} className="btn btn-primary">{busy ? "Sending…" : user ? "Send message" : "Open email draft →"}</button>
        </form>}
      </div>
    </section>
  );
}
