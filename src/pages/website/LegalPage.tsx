import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import "./legal.css";

const policies = {
  privacy: {
    title: "Privacy Policy",
    summary: "How Event Karya uses your information when you plan an event, offer services or contact support.",
    sections: [
      ["Accounts and profiles",
        "We use your name, contact details, sign-in credentials and verification information to create and secure your account, verify your email and manage access to customer and supplier features.",
        "Suppliers may provide business details, verification documents, service descriptions, prices and photos. We use these to review applications and display public listings. Keep private documents out of public descriptions and photo galleries."],
      ["Event planning and supplier contact",
        "Your selected location helps us show relevant vendors. Your package can include the event date, address, guest count, budget, preferred listings and notes. We use these details to prepare your request and match it with suppliers.",
        "When you submit a request, relevant details may be shared with matched suppliers so they can respond. Contact details may be shared when a connection is confirmed. Include only what suppliers need and get permission before sharing someone else’s information."],
      ["Payments, reviews and support",
        "We use supplier plan details, transaction references and payment status to verify subscriptions and provide invoices. Razorpay processes payments made through its checkout.",
        "Reviews and ratings may appear alongside supplier listings. We use support messages, attachments and related request references to investigate issues. Never include passwords, one-time codes or full payment card details in messages."],
      ["Information saved on your device",
        "The website uses browser storage for your location, theme, workspace preferences, shortlist and package draft. Draft details can remain on this browser after you leave. On shared devices, clear sensitive drafts and sign out when finished.",
        "You can clear site data in your browser. This can remove unsent drafts and preferences. It does not delete records already submitted to Event Karya."],
      ["Notifications and other providers",
        "If you enable browser notifications, Firebase Cloud Messaging uses a device token to deliver updates. You can revoke notification permission in your browser’s site settings.",
        "Service providers may process information needed to host the platform, verify accounts, deliver messages and handle payments. We may also disclose information when required by law."],
      ["Retention and your choices",
        "How long records are needed depends on their purpose, including active requests, payment records, disputes and legal obligations. You can edit profile details in your account.",
        "To request access, correction or deletion, withdraw consent where applicable, or raise a privacy concern, contact support with your registered email and a description of the request. We may need to verify your identity. Some records may need to be kept to meet legal obligations."],
    ],
  },
  terms: {
    title: "Terms and Conditions",
    summary: "What customers and suppliers can expect when using Event Karya to plan events and exchange quotes.",
    sections: [
      ["Using Event Karya",
        "These terms cover browsing listings, building packages, requesting quotes and offering services through Event Karya. Use the platform only if you can enter into an agreement or have authority to act for the person or business you represent.",
        "Keep your account details accurate and your sign-in credentials private. Contact support if you suspect someone else has accessed your account."],
      ["Listings and estimates",
        "Suppliers provide their service descriptions, prices and availability. A verification badge describes checks on a supplier and does not guarantee the quality or availability of a service.",
        "Package totals and comparisons are estimates. Check the price unit, guest count, hours, travel charges, taxes and inclusions before choosing a quote. Illustrative images on the website may differ from a supplier’s actual venue or work."],
      ["Requests and bookings",
        "Submitting a request allows matched suppliers to review your brief and respond. Saving a listing, adding it to a package or sending a request does not reserve a date.",
        "Before paying a deposit, confirm the date, venue, scope, total cost, payment schedule and cancellation terms in writing with the supplier. Keep a copy of the agreed quote. The supplier is responsible for delivering the services it agrees to provide."],
      ["Supplier responsibilities",
        "Provide accurate business and verification details, maintain current listings and disclose extra charges or restrictions before a customer commits. Only upload content you have permission to use.",
        "Use customer information only to handle the relevant enquiry or booking. Do not send unrelated promotions, share private briefs without permission or publish misleading reviews."],
      ["Plans and payments",
        "Review the fees, duration, features and usage limits shown for a supplier plan before paying. A subscription does not guarantee a particular number of enquiries or confirmed bookings. Keep the payment reference and invoice for support."],
      ["Changes, cancellations and refunds",
        "For a change or cancellation, contact the supplier promptly and refer to your written booking agreement. Eligibility for a refund depends on the applicable terms and consumer protections.",
        "For supplier subscription billing issues or disputed platform charges, contact Event Karya with the transaction reference and a description of the issue. Do not send payment credentials."],
      ["Safe use and disputes",
        "Do not impersonate others, post unlawful or abusive content, submit fake enquiries or interfere with the platform. Report suspected misuse or a service dispute through support with relevant dates, messages and references.",
        "These terms do not limit rights or remedies that cannot be excluded under applicable law."],
    ],
  },
};

export default function LegalPage({ page }: { page: keyof typeof policies }) {
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
    return () => cancelAnimationFrame(frame);
  }, [hash, page]);
  const policy = policies[page];
  const privacy = page === "privacy";
  return (
    <article className="container legal-page">
      <title>{policy.title} | Event Karya</title>
      <header>
        <span>Event Karya · Updated <time dateTime="2026-12-13">13 December 2026</time></span>
        <h1>{policy.title}</h1>
        <p>{policy.summary}</p>
      </header>
      <div className="legal-columns">
        <nav aria-label="On this page">
          <strong>On this page</strong>
          {policy.sections.map(([title], index) => (
            <a key={title} href={`#${page}-${index + 1}`}>{title}</a>
          ))}
          <a href="#legal-contact">Contact support</a>
        </nav>
        <div>
          {policy.sections.map(([title, ...paragraphs], index) => (
            <section key={title} id={`${page}-${index + 1}`} tabIndex={-1}>
              <h2>{title}</h2>
              {paragraphs.map(text => <p key={text}>{text}</p>)}
            </section>
          ))}
          <section id="legal-contact" tabIndex={-1}>
            <h2>Contact support</h2>
            <p>Email <a href="mailto:support@eventkarya.in">support@eventkarya.in</a> or <Link to="/contact">contact our team</Link> with questions or complaints.</p>
            <Link to={privacy ? "/terms-and-conditions" : "/privacy-policy"}>
              Read our {privacy ? policies.terms.title : policies.privacy.title} →
            </Link>
          </section>
        </div>
      </div>
    </article>
  );
}
