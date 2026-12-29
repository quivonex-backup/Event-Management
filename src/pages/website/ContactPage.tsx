import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createSupportTicket, type TicketCategory } from "../../api/platform";
import { Breadcrumbs } from "../../components/ui/PlatformUI";
import { useAuth } from "../../context/AuthContext";
import { usePackage } from "../../context/PackageContext";
import { MotionSection } from "../../components/ui/MotionPrimitives";
import "./contact.css";

const email = "support@eventkarya.in";
const topics = [
  { id: "REQUEST", label: "Events & bookings", icon: "M3 5h18v16H3zM7 3v5M17 3v5M3 11h18M8 15h2", subject: "Help with my event request", prompt: "Tell us your event date, city and what you need help planning." },
  { id: "LISTING", label: "Listings", icon: "M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M15 8h1", subject: "Help with a supplier listing", prompt: "Include the business name or listing link and describe what happened." },
  { id: "PAYMENT", label: "Payments", icon: "M3 5h18v14H3zM3 10h18M7 15h4", subject: "Question about a payment", prompt: "Include the payment date and reference. Leave out card numbers, PINs and OTPs." },
  { id: "ACCOUNT", label: "Account", icon: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2q0-5 8-5t8 5v2", subject: "Help with my account", prompt: "Describe the issue and any error you saw. Please leave out passwords and OTPs." },
  { id: "OTHER", label: "Other", icon: "M3 4h18v13H9l-6 4zM7 10h1m4 0h1m4 0h1", subject: "What would you like to ask?", prompt: "Share your question or feedback with our team." },
] satisfies { id: TicketCategory; label: string; icon: string; subject: string; prompt: string }[];

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>;
}

export default function ContactPage() {
  const { user, portalView } = useAuth();
  const { showToast } = usePackage();
  const supportPath = "/" + portalView + "/support";
  const [topic, setTopic] = useState(topics[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(false);
  const limit = user ? 3000 : 800;

  function clearFeedback() {
    setError("");
    setDraft(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    clearFeedback();
    if (!subject.trim() || !message.trim()) {
      const msg = "Enter a subject and message before continuing.";
      setError(msg);
      showToast(msg, { tone: "error" });
      return;
    }
    if (!user) {
      const title = "[" + topic.label + "] " + subject.trim();
      window.location.href = "mailto:" + email + "?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(message.trim());
      setDraft(true);
      return;
    }
    setBusy(true);
    try {
      await createSupportTicket(portalView, { subject: subject.trim(), category: topic.id, message: message.trim(), attachment: file });
      setSent(true);
      showToast("Support ticket submitted.", { tone: "success" });
      setFile(null);
      setSubject("");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send your message. Try again or email us.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="container ek-page contact-page">
      <div className="contact-breadcrumbs">
        <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Contact us" }]} />
      </div>
      <MotionSection className="contact-intro">
        <span className="badge">Event Karya support</span>
        <h1>Contact us</h1>
        <p>Planning an event or managing your business? Choose a topic and tell us where you need help.</p>
        <div className="contact-hours">
          <span><strong>Support hours:</strong> Mon–Sat, 9:00 AM – 7:00 PM IST</span>
          <span><strong>Typical reply:</strong> Within a few hours</span>
        </div>
        <div className="contact-links">
          <a href={"mailto:" + email}>
            <Icon path="M3 5h18v14H3zM3 6l9 7 9-7" />
            <span>Email us<strong>{email}</strong></span>↗
          </a>
          <a href="tel:+912048509900">
            <Icon path="M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q-1 2-5 1Q4 18 3 6q0-2 1-3" />
            <span>Call us<strong>+91 20 4850 9900</strong></span>↗
          </a>
          {user && <Link to={supportPath}><Icon path={topics[4].icon} /><span>Track your support tickets</span>→</Link>}
        </div>
      </MotionSection>

      <MotionSection delay={0.06} className="card contact-form">
        {sent ? <div className="contact-success" role="status">
          <Icon path="M4 12l5 5L20 6" />
          <h2>Message sent</h2>
          <p>Your {topic.label.toLowerCase()} ticket is ready to track.</p>
          <Link className="btn btn-primary" to={supportPath}>View support tickets →</Link>
          <button className="btn btn-secondary" onClick={() => { setSent(false); setTopic(topics[0]); }}>New message</button>
        </div> : <form onSubmit={submit} aria-busy={busy} onChange={clearFeedback}>
          <h2>How can we help?</h2>
          <p className="contact-form-lede">Choose the closest topic and share the details you have so we can direct your message to the right place.</p>
          <fieldset disabled={busy}>
            <legend>Choose a topic</legend>
            <div className="contact-topics">
              {topics.map(option => (
                <label key={option.id}>
                  <input type="radio" name="category" value={option.id} checked={topic.id === option.id} onChange={() => setTopic(option)} />
                  <Icon path={option.icon} />{option.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="field">Subject
            <input required disabled={busy} name="subject" value={subject} onChange={e => setSubject(e.target.value)} maxLength={120} placeholder={topic.subject} />
          </label>
          <label className="field">
            <span className="contact-count">Message <small>{message.length} / {limit}</small></span>
            <textarea required disabled={busy} name="message" value={message} onChange={e => setMessage(e.target.value)} rows={5} maxLength={limit} placeholder={topic.prompt} />
          </label>
          {user ? <div className="contact-file">
            <input hidden ref={upload} type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} />
            {file ? <><span>{file.name}</span><button type="button" disabled={busy} onClick={() => { setFile(null); if (upload.current) upload.current.value = ""; }}>Remove</button></>
              : <><button type="button" disabled={busy} onClick={() => upload.current?.click()}>＋ Attach a file</button><small>PDF, JPG, PNG or WebP</small></>}
          </div> : <small>Send from your email app or <Link to="/login?redirect=/contact">sign in</Link> to create a support ticket.</small>}
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          {draft && !user && <small role="status">Finish sending in your email app. If it didn’t open, copy your message to {email}.</small>}
          <button disabled={busy} className="btn btn-primary">{busy ? "Sending…" : user ? "Send message →" : "Open email draft →"}</button>
        </form>}
      </MotionSection>

      <MotionSection delay={0.1} className="contact-faq">
        <h2>Quick answers</h2>
        <details>
          <summary>How do I compare photographers?</summary>
          <p>Choose Compare on each photographer’s listing, then open the comparison to review prices and services side by side.</p>
          <Link to="/services">Find suppliers →</Link>
        </details>
        <details>
          <summary>Where can I see my event requests?</summary>
          <p>Open Event requests in your customer dashboard to view updates or continue a saved draft.</p>
          <Link to="/customer/requests">View requests →</Link>
        </details>
        <details>
          <summary>How do I list my business?</summary>
          <p>Complete your profile, select Become a supplier and submit your business details. After approval, choose a subscription to publish listings.</p>
          <Link to={user ? "/customer/profile" : "/register"}>Get started →</Link>
        </details>
      </MotionSection>
    </section>
  );
}
