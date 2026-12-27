import planning from "../../assets/hero-brand-generated.png";
import reception from "../../assets/sky-reception.jpg";
import { useEffect } from "react";
import { Link } from "react-router-dom";

const STEPS = [
  {
    title: "Pick your city",
    body: "Choose the state and city for your event. Every venue and vendor list updates to match.",
  },
  {
    title: "Browse and shortlist",
    body: "Look through venues, photographers, decorators, caterers and more. Save the ones you like with a tap.",
  },
  {
    title: "Send one event brief",
    body: "Add your shortlist to a package, share your guest count and budget once, and reach every vendor together.",
  },
  {
    title: "Compare quotes and decide",
    body: "Quotes and replies come back to your dashboard, so you can compare them side by side and choose.",
  },
];

const CUSTOMER_POINTS = [
  "Search venues and vendors by city, category or keyword",
  "Build an event package instead of chasing vendors one by one",
  "Track every request, quote and reply from one dashboard",
  "Read and write reviews from real events",
];

const VENDOR_POINTS = [
  "Create a listing that shows your work, services and city",
  "Receive leads from people planning events near you",
  "Reply with quotes and manage conversations in one place",
  "Choose a plan that fits the size of your business",
];

const VALUES = [
  {
    title: "Clear information",
    body: "Listings say what a vendor offers and where. You should not need ten phone calls to find out.",
  },
  {
    title: "Fair to both sides",
    body: "Customers get comparable quotes. Vendors get serious enquiries from people who have shared their plans.",
  },
  {
    title: "Built for Indian events",
    body: "From a small ceremony to a multi-day wedding, the platform is designed around how events here are planned.",
  },
];

export default function AboutPage() {
  useEffect(() => {
    const previous = document.title;
    document.title = "About Event Karya";
    return () => {
      document.title = previous;
    };
  }, []);

  return (
    <main className="ek-about">
      <style>{`
        .ek-about { color: var(--text); }
        .ek-about *, .ek-about *::before, .ek-about *::after { box-sizing: border-box; }
        .ek-about h1, .ek-about h2, .ek-about h3, .ek-about p, .ek-about ul, .ek-about ol {
          margin: 0;
        }
        .ek-about a { text-decoration: none; }

        .ek-about-section { padding-block: clamp(2.5rem, 6vw, 4.5rem); }
        .ek-about-heading {
          font-family: var(--font-display);
          font-size: clamp(1.5rem, 3.2vw, 2.1rem);
          font-weight: 800;
          letter-spacing: -0.015em;
          line-height: 1.2;
          color: var(--text);
        }
        .ek-about-lede {
          margin-top: 0.8rem;
          max-width: 40rem;
          font-size: 1.02rem;
          line-height: 1.7;
          color: var(--muted);
        }

        /* Hero */
        .ek-about-hero {
          background: linear-gradient(115deg, #fff, var(--hero-tint));
          color: var(--text);
          padding-block: clamp(2.5rem, 6vw, 4.25rem);
          border-bottom: 1px solid var(--border);
        }
        .ek-about-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem;
          margin-top: 2rem;
        }
        .ek-about-stat {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 1rem 1.15rem;
          box-shadow: var(--shadow);
          display: grid;
          gap: 0.2rem;
        }
        .ek-about-stat strong {
          font-size: 1.15rem;
          color: var(--primary-dark);
        }
        .ek-about-stat span {
          font-size: 0.85rem;
          color: var(--muted);
          line-height: 1.45;
        }
        .ek-about-grid-cards {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 1rem;
          margin-top: 1.5rem;
        }
        .ek-about-mini-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 14px;
          padding: 1.15rem;
          box-shadow: var(--shadow);
          display: grid;
          gap: 0.4rem;
        }
        .ek-about-mini-card strong {
          font-size: 1rem;
          color: var(--primary-dark);
        }
        .ek-about-mini-card p {
          font-size: 0.88rem;
          color: var(--muted);
          line-height: 1.55;
        }
        .ek-about-hero h1 {
          max-width: 18ch;
          font-family: var(--font-display);
          font-size: clamp(2.1rem, 6vw, 3.6rem);
          font-weight: 800;
          letter-spacing: -0.02em;
          line-height: 1.08;
        }
        .ek-about-hero p {
          margin-top: 1.1rem;
          max-width: 38rem;
          font-size: clamp(1rem, 1.6vw, 1.15rem);
          line-height: 1.7;
          color: var(--muted);
        }
        .ek-about-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.7rem;
          margin-top: 1.75rem;
        }
        .ek-about-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.8rem;
          padding: 0 1.4rem;
          border-radius: 999px;
          font-size: 0.92rem;
          font-weight: 700;
          transition: background 140ms ease, transform 140ms ease;
        }
        .ek-about-btn-light {
          background: #ffffff;
          color: var(--plum-dark);
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
        }
        .ek-about-btn-light:hover { background: var(--soft); color: var(--plum-dark); }
        .ek-about-btn-ghost {
          border: 1px solid rgba(255, 255, 255, 0.55);
          color: #ffffff;
        }
        .ek-about-btn-ghost:hover { background: rgba(255, 255, 255, 0.16); color: #ffffff; }
        .ek-about-btn-plum {
          background: var(--plum);
          color: #ffffff;
        }
        .ek-about-btn-plum:hover { background: var(--plum-dark); color: #ffffff; }
        .ek-about-btn-outline {
          border: 1px solid var(--plum);
          color: var(--plum);
        }
        .ek-about-btn-outline:hover { background: var(--soft); color: var(--plum-dark); }

        .ek-about-intro {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          align-items: center;
          gap: clamp(1.5rem, 5vw, 4rem);
        }
        .ek-about-photo {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 10;
          max-height: 360px;
          object-fit: cover;
          border-radius: 1.25rem;
          box-shadow: 0 12px 30px rgba(0, 0, 0, 0.08);
        }
        .ek-about-story .ek-about-photo { margin-top: 0; }
        .ek-about-hero .ek-about-btn-light { background: var(--primary); color: white; }
        .ek-about-hero .ek-about-btn-ghost { border-color: var(--primary); color: var(--primary); }
        .ek-about-hero .ek-about-btn:hover { background: var(--primary-dark); color: white; }

        /* Story */
        .ek-about-story {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
          gap: clamp(1.5rem, 5vw, 4rem);
          align-items: start;
        }
        .ek-about-story-body { display: grid; gap: 1rem; }
        .ek-about-story-body p {
          font-size: 1.02rem;
          line-height: 1.75;
          color: var(--text);
        }

        /* Audience panels */
        .ek-about-audience { background: var(--soft); }
        .ek-about-panels {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.25rem;
          margin-top: 2rem;
        }
        .ek-about-panel {
          display: flex;
          flex-direction: column;
          gap: 1rem;
          padding: clamp(1.25rem, 3vw, 2rem);
          border-radius: 18px;
          border: 1px solid var(--border);
          background: var(--surface);
        }
        .ek-about-panel h3 {
          font-family: var(--font-display);
          font-size: 1.25rem;
          font-weight: 800;
        }
        .ek-about-panel ul {
          display: grid;
          gap: 0.65rem;
          padding: 0;
          list-style: none;
          flex: 1;
        }
        .ek-about-panel li {
          position: relative;
          padding-left: 1.5rem;
          font-size: 0.95rem;
          line-height: 1.55;
        }
        .ek-about-panel li::before {
          content: "";
          position: absolute;
          left: 0;
          top: 0.45rem;
          width: 0.55rem;
          height: 0.55rem;
          border-radius: 999px;
          background: var(--plum);
        }
        .ek-about-panel .ek-about-btn { align-self: flex-start; }

        /* Steps (a real sequence, so numbered) */
        .ek-about-steps {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1.5rem;
          margin-top: 2.25rem;
          padding: 0;
          list-style: none;
          counter-reset: ek-step;
        }
        .ek-about-steps li {
          counter-increment: ek-step;
          padding-top: 1rem;
          border-top: 3px solid var(--plum);
        }
        .ek-about-steps li::before {
          content: counter(ek-step);
          display: block;
          margin-bottom: 0.5rem;
          font-family: var(--font-display);
          font-size: 1.7rem;
          font-weight: 800;
          color: var(--plum);
        }
        .ek-about-steps h3 { font-size: 1.02rem; font-weight: 800; }
        .ek-about-steps p {
          margin-top: 0.4rem;
          font-size: 0.9rem;
          line-height: 1.6;
          color: var(--muted);
        }

        /* Values */
        .ek-about-values {
          display: grid;
          margin-top: 1.75rem;
          border-top: 1px solid var(--border);
        }
        .ek-about-value {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
          gap: 1rem 2.5rem;
          padding-block: 1.4rem;
          border-bottom: 1px solid var(--border);
        }
        .ek-about-value h3 { font-size: 1.08rem; font-weight: 800; }
        .ek-about-value p { line-height: 1.7; color: var(--muted); }

        /* Closing call to action */
        .ek-about-cta {
          background: var(--plum-dark);
          color: #ffffff;
          text-align: center;
          padding-block: clamp(2.5rem, 6vw, 4rem);
        }
        .ek-about-cta h2 {
          font-family: var(--font-display);
          font-size: clamp(1.5rem, 3.4vw, 2.2rem);
          font-weight: 800;
          letter-spacing: -0.015em;
        }
        .ek-about-cta p {
          margin: 0.7rem auto 0;
          max-width: 34rem;
          line-height: 1.65;
          color: rgba(255, 255, 255, 0.88);
        }
        .ek-about-cta .ek-about-actions { justify-content: center; }

        @media (max-width: 59.99rem) {
          .ek-about-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-about-intro, .ek-about-story { grid-template-columns: 1fr; }
        }
        @media (max-width: 40rem) {
          .ek-about-panels { grid-template-columns: 1fr; }
          .ek-about-steps { grid-template-columns: 1fr; }
          .ek-about-value { grid-template-columns: 1fr; gap: 0.4rem; }
          .ek-about-btn { width: 100%; }
          .ek-about-panel .ek-about-btn { align-self: stretch; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-about-btn { transition: none; }
        }
      `}</style>

      {/* Hero */}
      <section className="ek-about-hero">
        <div className="container ek-about-intro">
          <div>
            <h1>Plan the whole event in one place.</h1>
            <p>
              Event Karya connects people planning weddings and events with the venues and
              vendors who make them happen. Search, shortlist, send one brief and compare
              quotes without the endless phone calls.
            </p>
            <div className="ek-about-actions">
              <Link to="/services" className="ek-about-btn ek-about-btn-plum">
                Browse vendors
              </Link>
              <Link to="/package-builder" className="ek-about-btn ek-about-btn-outline">
                Build a package
              </Link>
            </div>
          </div>
          <img className="ek-about-photo" src={planning} width="1536" height="1024" alt="Warmly lit wedding reception table with floral decor" />
        </div>
        <div className="container">
          <div className="ek-about-stats">
            <div className="ek-about-stat">
              <strong>🛡 100% Verified</strong>
              <span>Business &amp; bank-checked suppliers before going live</span>
            </div>
            <div className="ek-about-stat">
              <strong>⚡ 24–48h Quotes</strong>
              <span>Send one event brief and compare real pricing fast</span>
            </div>
            <div className="ek-about-stat">
              <strong>₹0 Booking Fee</strong>
              <span>Building packages and requesting quotes is free for hosts</span>
            </div>
            <div className="ek-about-stat">
              <strong>📍 Pan-India Reach</strong>
              <span>Serving Pune, Mumbai, Satara, Solapur, Delhi NCR &amp; more</span>
            </div>
          </div>
        </div>
      </section>

      {/* Story */}
      <section className="ek-about-section">
        <div className="container ek-about-story">
          <img className="ek-about-photo" loading="lazy" src={reception} width="1536" height="1024" alt="A lakeside reception with blue tableware and fresh flowers" />
          <div className="ek-about-story-body">
            <h2 className="ek-about-heading">Why we built Event Karya</h2>
            <p>
              Planning an event usually means finding a venue, then a photographer, then a
              decorator, then a caterer, and repeating the same details to each of them.
              Prices are unclear, replies are slow and it is hard to compare anything.
            </p>
            <p>
              Event Karya puts that work in one place. Customers describe their event once
              and reach many vendors at the same time. Vendors get a clear brief from
              someone who is actually planning, instead of a vague enquiry.
            </p>
            <p>
              We want planning to feel organised, and we want good local vendors to be easy
              to find. Every supplier on Event Karya is verified, so families and event
              organisers can shortlist venues, decorators, caterers, and photographers with
              confidence.
            </p>
            <p>
              Whether you are hosting an intimate haldi, a grand destination wedding, or a
              corporate celebration, Event Karya helps you compare transparent quotes, track
              every service in one package, and connect directly with the right team.
            </p>
          </div>
        </div>
      </section>

      {/* Audience */}
      <section className="ek-about-section ek-about-audience">
        <div className="container">
          <h2 className="ek-about-heading">Made for both sides of the event</h2>
          <p className="ek-about-lede">
            Whether you are hosting or hired, the same platform keeps requests and replies
            together.
          </p>

          <div className="ek-about-panels">
            <article className="ek-about-panel">
              <h3>If you are planning an event</h3>
              <ul>
                {CUSTOMER_POINTS.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <Link to="/services" className="ek-about-btn ek-about-btn-plum">
                Find venues and vendors
              </Link>
            </article>

            <article className="ek-about-panel">
              <h3>If you run an event business</h3>
              <ul>
                {VENDOR_POINTS.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              <Link to="/account/profile?apply=1" className="ek-about-btn ek-about-btn-outline">
                List your business
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="ek-about-section">
        <div className="container">
          <h2 className="ek-about-heading">How it works</h2>
          <ol className="ek-about-steps">
            {STEPS.map((s) => (
              <li key={s.title}>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Values */}
      <section className="ek-about-section" style={{ paddingTop: 0 }}>
        <div className="container">
          <h2 className="ek-about-heading">What we care about</h2>
          <div className="ek-about-values">
            {VALUES.map((v) => (
              <div key={v.title} className="ek-about-value">
                <h3>{v.title}</h3>
                <p>{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Celebrations we cover */}
      <section className="ek-about-section" style={{ background: "var(--soft)" }}>
        <div className="container">
          <h2 className="ek-about-heading">Every celebration, all in one place</h2>
          <p className="ek-about-lede">
            From intimate home ceremonies to grand multi-day weddings, Event Karya brings the right venues, caterers, decorators, and artists together.
          </p>
          <div className="ek-about-grid-cards">
            {[
              ["💒 Weddings & Mangal Karyalays", "Full venue, mandap decor, catering, photography, band, and pandit coordination."],
              ["🌼 Haldi, Mehendi & Sangeet", "Curated floral setups, mehendi artists, DJs, sound & lighting packages."],
              ["🎂 Birthdays & Naming Ceremonies", "Theme decor, cakes, photography, and family dining packages."],
              ["🏡 Housewarming & Puja", "Traditional decorators, caterers, and auspicious Muhurat date planning."],
              ["🏢 Corporate & Gala Events", "Banquet halls, AV setup, hospitality catering, and event management."],
              ["💌 Digital E-Invites & RSVPs", "Design shareable wedding e-invites and track confirmed guest headcounts online."],
            ].map(([title, desc]) => (
              <article key={title} className="ek-about-mini-card">
                <strong>{title}</strong>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="ek-about-cta">
        <div className="container">
          <h2>Ready to start planning?</h2>
          <p>
            Pick your city, shortlist what you like and send your first event brief today.
          </p>
          <div className="ek-about-actions">
            <Link to="/package-builder" className="ek-about-btn ek-about-btn-light">
              Build a package
            </Link>
            <Link to="/register" className="ek-about-btn ek-about-btn-ghost">
              Create an account
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
