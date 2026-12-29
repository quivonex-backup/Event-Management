import { useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import planning from "../../assets/hero-brand-generated.png";
import palaceImg from "../../assets/sky-palace.jpg";
import hostsImg from "../../assets/hero-services-couple-generated.png";
import vendorsImg from "../../assets/package-sangeet-generated.png";
import weddingImg from "../../assets/package-wedding-generated.png";
import haldiImg from "../../assets/package-haldi-generated.png";
import birthdayImg from "../../assets/package-birthday-generated.png";
import engagementImg from "../../assets/package-engagement-generated.png";
import corporateImg from "../../assets/package-corporate-generated.png";
import destinationImg from "../../assets/package-destination-generated.png";
import { TiltCard } from "../../components/ui/MotionPrimitives";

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

const CELEBRATIONS = [
  {
    title: "Weddings & Mangal Karyalays",
    desc: "Full venue, mandap decor, catering, photography, band, and pandit coordination.",
    img: weddingImg,
    to: "/services",
  },
  {
    title: "Haldi, Mehendi & Sangeet",
    desc: "Curated floral setups, mehendi artists, DJs, sound & lighting packages.",
    img: haldiImg,
    to: "/services",
  },
  {
    title: "Birthdays & Naming Ceremonies",
    desc: "Theme decor, cakes, photography, and family dining packages.",
    img: birthdayImg,
    to: "/services",
  },
  {
    title: "Engagements & Receptions",
    desc: "Romantic backdrops, live music, lighting, and candid photography.",
    img: engagementImg,
    to: "/services",
  },
  {
    title: "Corporate & Gala Events",
    desc: "Banquet halls, AV setup, hospitality catering, and event management.",
    img: corporateImg,
    to: "/services",
  },
  {
    title: "Destination Celebrations",
    desc: "Curated resorts, heritage palaces, and end-to-end multi-day coordination.",
    img: destinationImg,
    to: "/venues",
  },
];

const EASE = [0.22, 1, 0.36, 1] as const;

export default function AboutPage() {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const previous = document.title;
    document.title = "About Event Karya";
    return () => {
      document.title = previous;
    };
  }, []);

  const slideLeft = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, x: -52 },
          whileInView: { opacity: 1, x: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: { duration: 0.6, delay, ease: EASE },
        };

  const slideRight = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, x: 52 },
          whileInView: { opacity: 1, x: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: { duration: 0.6, delay, ease: EASE },
        };

  const fadeUp = (delay = 0) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 28 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.2 },
          transition: { duration: 0.55, delay, ease: EASE },
        };

  return (
    <main className="ek-about">
      <style>{`
        .ek-about { color: var(--text); overflow-x: clip; }
        .ek-about *, .ek-about *::before, .ek-about *::after { box-sizing: border-box; }
        .ek-about h1, .ek-about h2, .ek-about h3, .ek-about p, .ek-about ul, .ek-about ol {
          margin: 0;
        }
        .ek-about a { text-decoration: none; }

        .ek-about-section { padding-block: clamp(2.5rem, 6vw, 4.5rem); }
        .ek-about-heading {
          font-family: var(--font-display);
          font-size: clamp(1.5rem, 3.2vw, 2.2rem);
          font-weight: 800;
          letter-spacing: -0.015em;
          line-height: 1.2;
          color: var(--text);
        }
        .ek-about-lede {
          margin-top: 0.7rem;
          max-width: 40rem;
          font-size: 1rem;
          line-height: 1.65;
          color: var(--muted);
        }

        /* Hero */
        .ek-about-hero {
          background: linear-gradient(125deg, var(--surface) 0%, var(--hero-tint, var(--soft)) 100%);
          color: var(--text);
          padding-block: clamp(2.25rem, 5.5vw, 4rem);
          border-bottom: 1px solid var(--border);
        }
        .ek-about-eyebrow {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          margin-bottom: 0.75rem;
          padding: 0.28rem 0.75rem;
          border-radius: 999px;
          background: color-mix(in srgb, var(--primary) 12%, transparent);
          color: var(--primary-dark, var(--primary));
          font-size: 0.76rem;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }
        .ek-about-intro {
          display: grid;
          grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr);
          align-items: center;
          gap: clamp(1.5rem, 5vw, 3.75rem);
        }
        .ek-about-hero h1 {
          max-width: 17ch;
          font-family: var(--font-display);
          font-size: clamp(2rem, 5vw, 3.4rem);
          font-weight: 800;
          letter-spacing: -0.025em;
          line-height: 1.08;
        }
        .ek-about-hero p {
          margin-top: 1rem;
          max-width: 36rem;
          font-size: clamp(0.98rem, 1.5vw, 1.12rem);
          line-height: 1.68;
          color: var(--muted);
        }
        .ek-about-photo-frame {
          position: relative;
          border-radius: 1.35rem;
          overflow: hidden;
          border: 1px solid var(--border);
          box-shadow: 0 18px 40px rgba(32, 14, 24, 0.14);
        }
        .ek-about-photo {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 10;
          max-height: 390px;
          object-fit: cover;
          transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-about-photo-frame:hover .ek-about-photo {
          transform: scale(1.045);
        }

        .ek-about-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 0.7rem;
          margin-top: 1.5rem;
        }
        .ek-about-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 2.75rem;
          padding: 0 1.35rem;
          border-radius: 999px;
          font-size: 0.92rem;
          font-weight: 700;
          transition: background 160ms ease, transform 160ms ease, box-shadow 160ms ease;
        }
        .ek-about-btn:hover { transform: translateY(-2px); }
        .ek-about-btn-light {
          background: #ffffff;
          color: var(--plum-dark, var(--primary-dark));
          box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
        }
        .ek-about-btn-light:hover { background: var(--soft); color: var(--primary-dark); }
        .ek-about-btn-ghost {
          border: 1px solid rgba(255, 255, 255, 0.55);
          color: #ffffff;
        }
        .ek-about-btn-ghost:hover { background: rgba(255, 255, 255, 0.16); color: #ffffff; }
        .ek-about-btn-plum {
          background: var(--primary);
          color: #ffffff;
          box-shadow: 0 6px 16px color-mix(in srgb, var(--primary) 26%, transparent);
        }
        .ek-about-btn-plum:hover { background: var(--primary-dark); color: #ffffff; }
        .ek-about-btn-outline {
          border: 1px solid var(--primary);
          color: var(--primary-dark, var(--primary));
          background: var(--surface);
        }
        .ek-about-btn-outline:hover { background: var(--soft); }

        .ek-about-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
          gap: 0.9rem;
          margin-top: 2rem;
        }
        .ek-about-stat {
          background: var(--surface);
          border: 1px solid color-mix(in srgb, var(--primary) 16%, var(--border));
          border-radius: 14px;
          padding: 1rem 1.15rem;
          box-shadow: 0 4px 14px rgba(32, 14, 24, 0.05);
          display: grid;
          gap: 0.25rem;
          transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease, box-shadow 220ms ease;
        }
        .ek-about-stat:hover {
          transform: translateY(-3px);
          border-color: var(--primary);
          box-shadow: 0 12px 24px rgba(32, 14, 24, 0.1);
        }
        .ek-about-stat strong { font-size: 1.08rem; color: var(--primary-dark); }
        .ek-about-stat span { font-size: 0.84rem; color: var(--muted); line-height: 1.45; }

        /* Story */
        .ek-about-story {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
          gap: clamp(1.5rem, 5vw, 3.75rem);
          align-items: center;
        }
        .ek-about-story-body { display: grid; gap: 0.95rem; }
        .ek-about-story-body p {
          font-size: 1rem;
          line-height: 1.72;
          color: var(--muted);
        }

        /* Audience panels with photo headers */
        .ek-about-audience { background: var(--soft); }
        .ek-about-panels {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1.35rem;
          margin-top: 1.75rem;
        }
        .ek-about-panel {
          display: flex;
          flex-direction: column;
          height: 100%;
          border-radius: 18px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: 0 8px 24px rgba(32, 14, 24, 0.06);
          overflow: hidden;
          transition: border-color 220ms ease, box-shadow 220ms ease;
        }
        .ek-about-panel:hover {
          border-color: var(--primary);
          box-shadow: 0 16px 34px rgba(32, 14, 24, 0.12);
        }
        .ek-about-panel-media {
          height: 205px;
          overflow: hidden;
          position: relative;
          background: var(--soft);
        }
        .ek-about-panel-media img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: center 25%;
          display: block;
          transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-about-panel:hover .ek-about-panel-media img { transform: scale(1.05); }
        .ek-about-panel-body {
          display: flex;
          flex-direction: column;
          gap: 0.9rem;
          padding: clamp(1.15rem, 2.6vw, 1.65rem);
          flex: 1;
        }
        .ek-about-panel h3 {
          font-family: var(--font-display);
          font-size: 1.22rem;
          font-weight: 800;
        }
        .ek-about-panel ul {
          display: grid;
          gap: 0.55rem;
          padding: 0;
          list-style: none;
          flex: 1;
        }
        .ek-about-panel li {
          position: relative;
          padding-left: 1.35rem;
          font-size: 0.92rem;
          line-height: 1.5;
          color: var(--text);
        }
        .ek-about-panel li::before {
          content: "✓";
          position: absolute;
          left: 0;
          top: 0;
          color: var(--primary);
          font-weight: 800;
        }
        .ek-about-panel .ek-about-btn { align-self: flex-start; }

        /* Steps */
        .ek-about-steps {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 1.1rem;
          margin-top: 1.85rem;
          padding: 0;
          list-style: none;
        }
        .ek-about-step-card {
          height: 100%;
          padding: 1.2rem;
          border-radius: 16px;
          border: 1px solid var(--border);
          background: var(--surface);
          box-shadow: 0 4px 16px rgba(32, 14, 24, 0.05);
          display: grid;
          gap: 0.45rem;
          align-content: start;
          transition: transform 200ms ease, border-color 200ms ease, box-shadow 200ms ease;
        }
        .ek-about-step-card:hover {
          transform: translateY(-4px);
          border-color: var(--primary);
          box-shadow: 0 14px 28px rgba(32, 14, 24, 0.1);
        }
        .ek-about-step-num {
          width: 2.25rem;
          height: 2.25rem;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: color-mix(in srgb, var(--primary) 13%, transparent);
          color: var(--primary-dark, var(--primary));
          font-family: var(--font-display);
          font-size: 1.05rem;
          font-weight: 800;
        }
        .ek-about-step-card h3 { font-size: 1.02rem; font-weight: 800; margin-top: 0.2rem; }
        .ek-about-step-card p { font-size: 0.88rem; line-height: 1.58; color: var(--muted); }

        /* Values */
        .ek-about-values {
          display: grid;
          gap: 0.85rem;
          margin-top: 1.65rem;
        }
        .ek-about-value {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
          gap: 0.75rem 2rem;
          padding: 1.25rem 1.4rem;
          border-radius: 14px;
          border: 1px solid var(--border);
          background: var(--surface);
          transition: border-color 200ms ease, box-shadow 200ms ease, transform 200ms ease;
        }
        .ek-about-value:hover {
          border-color: var(--primary);
          box-shadow: 0 10px 24px rgba(32, 14, 24, 0.08);
          transform: translateY(-2px);
        }
        .ek-about-value h3 { font-size: 1.06rem; font-weight: 800; color: var(--primary-dark); }
        .ek-about-value p { line-height: 1.65; color: var(--muted); font-size: 0.94rem; }

        /* Celebrations photo cards */
        .ek-about-celeb-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 1.2rem;
          margin-top: 1.75rem;
        }
        .ek-about-celeb-card {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          min-height: 255px;
          border-radius: 16px;
          overflow: hidden;
          color: #ffffff !important;
          border: 1px solid var(--border);
          box-shadow: 0 10px 26px rgba(32, 14, 24, 0.12);
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 240ms ease;
        }
        .ek-about-celeb-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 18px 38px rgba(32, 14, 24, 0.2);
        }
        .ek-about-celeb-card img {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ek-about-celeb-card:hover img { transform: scale(1.07); }
        .ek-about-celeb-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(180deg, rgba(20, 8, 16, 0.08) 0%, rgba(20, 8, 16, 0.3) 45%, rgba(20, 8, 16, 0.86) 100%);
        }
        .ek-about-celeb-copy {
          position: relative;
          z-index: 1;
          padding: 1.15rem 1.2rem;
          display: grid;
          gap: 0.25rem;
        }
        .ek-about-celeb-copy strong { font-size: 1.06rem; font-weight: 700; color: #fff; }
        .ek-about-celeb-copy span { font-size: 0.82rem; line-height: 1.45; color: rgba(255, 255, 255, 0.88); }

        /* Closing CTA */
        .ek-about-cta {
          background: linear-gradient(135deg, var(--primary-dark, var(--plum-dark)) 0%, var(--primary) 100%);
          color: #ffffff;
          text-align: center;
          padding-block: clamp(2.5rem, 6vw, 4rem);
        }
        .ek-about-cta h2 {
          font-family: var(--font-display);
          font-size: clamp(1.5rem, 3.4vw, 2.25rem);
          font-weight: 800;
          letter-spacing: -0.015em;
          color: #ffffff;
        }
        .ek-about-cta p {
          margin: 0.7rem auto 0;
          max-width: 34rem;
          line-height: 1.65;
          color: rgba(255, 255, 255, 0.9);
        }
        .ek-about-cta .ek-about-actions { justify-content: center; }

        @media (max-width: 64rem) {
          .ek-about-celeb-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .ek-about-steps { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 59.99rem) {
          .ek-about-intro, .ek-about-story { grid-template-columns: 1fr; }
        }
        @media (max-width: 40rem) {
          .ek-about-panels,
          .ek-about-steps,
          .ek-about-celeb-grid { grid-template-columns: 1fr; }
          .ek-about-value { grid-template-columns: 1fr; gap: 0.35rem; }
          .ek-about-btn { width: 100%; }
          .ek-about-panel .ek-about-btn { align-self: stretch; }
          .ek-about-celeb-card { min-height: 220px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .ek-about-btn, .ek-about-photo, .ek-about-stat, .ek-about-panel,
          .ek-about-panel-media img, .ek-about-step-card, .ek-about-value,
          .ek-about-celeb-card, .ek-about-celeb-card img { transition: none; }
        }
      `}</style>

      {/* Hero: text slides from left, photo slides from right */}
      <section className="ek-about-hero">
        <div className="container ek-about-intro">
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, x: -46 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <span className="ek-about-eyebrow">About Event Karya</span>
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
          </motion.div>
          <motion.div
            className="ek-about-photo-frame"
            initial={prefersReduced ? false : { opacity: 0, x: 46 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.65, delay: 0.1, ease: EASE }}
          >
            <img
              className="ek-about-photo"
              src={planning}
              width="1536"
              height="1024"
              alt="Warmly lit wedding reception table with floral decor"
            />
          </motion.div>
        </div>

        <div className="container">
          <div className="ek-about-stats">
            {[
              ["🛡 100% Verified", "Business & bank-checked suppliers before going live"],
              ["⚡ 24–48h Quotes", "Send one event brief and compare real pricing fast"],
              ["₹0 Booking Fee", "Building packages and requesting quotes is free for hosts"],
              ["📍 Pan-India Reach", "Serving Pune, Mumbai, Satara, Solapur, Delhi NCR & more"],
            ].map(([title, sub], idx) => (
              <motion.div
                key={title}
                className="ek-about-stat"
                {...(idx % 2 === 0 ? slideLeft(idx * 0.06) : slideRight(idx * 0.06))}
              >
                <strong>{title}</strong>
                <span>{sub}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Story: photo from left, copy from right */}
      <section className="ek-about-section">
        <div className="container ek-about-story">
          <motion.div className="ek-about-photo-frame" {...slideLeft()}>
            <img
              className="ek-about-photo"
              loading="lazy"
              src={palaceImg}
              width="1536"
              height="1024"
              alt="Grand Indian heritage palace courtyard set up for a celebration"
            />
          </motion.div>
          <motion.div className="ek-about-story-body" {...slideRight(0.08)}>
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
              Every supplier on Event Karya is verified, so families and organisers can
              shortlist venues, decorators, caterers, and photographers with confidence.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Audience: left card from left, right card from right */}
      <section className="ek-about-section ek-about-audience">
        <div className="container">
          <motion.div {...fadeUp()}>
            <h2 className="ek-about-heading">Made for both sides of the event</h2>
            <p className="ek-about-lede">
              Whether you are hosting or hired, the same platform keeps requests and replies together.
            </p>
          </motion.div>

          <div className="ek-about-panels">
            <motion.div {...slideLeft(0.05)} style={{ height: "100%" }}>
              <TiltCard maxTilt={2.5} style={{ height: "100%" }}>
                <article className="ek-about-panel">
                  <div className="ek-about-panel-media">
                    <img src={hostsImg} alt="Happy Indian couple celebrating their wedding" loading="lazy" />
                  </div>
                  <div className="ek-about-panel-body">
                    <h3>If you are planning an event</h3>
                    <ul>
                      {CUSTOMER_POINTS.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                    <Link to="/services" className="ek-about-btn ek-about-btn-plum">
                      Find venues and vendors
                    </Link>
                  </div>
                </article>
              </TiltCard>
            </motion.div>

            <motion.div {...slideRight(0.05)} style={{ height: "100%" }}>
              <TiltCard maxTilt={2.5} style={{ height: "100%" }}>
                <article className="ek-about-panel">
                  <div className="ek-about-panel-media">
                    <img src={vendorsImg} alt="Live event stage and entertainment team" loading="lazy" />
                  </div>
                  <div className="ek-about-panel-body">
                    <h3>If you run an event business</h3>
                    <ul>
                      {VENDOR_POINTS.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                    <Link to="/account/profile?apply=1" className="ek-about-btn ek-about-btn-outline">
                      List your business
                    </Link>
                  </div>
                </article>
              </TiltCard>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How it works: alternating left/right cards */}
      <section className="ek-about-section">
        <div className="container">
          <motion.h2 className="ek-about-heading" {...fadeUp()}>
            How it works
          </motion.h2>
          <ol className="ek-about-steps">
            {STEPS.map((s, idx) => (
              <motion.li
                key={s.title}
                className="ek-about-step-card"
                {...(idx % 2 === 0 ? slideLeft(idx * 0.06) : slideRight(idx * 0.06))}
              >
                <span className="ek-about-step-num">{idx + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* Values: alternating left/right */}
      <section className="ek-about-section" style={{ paddingTop: 0 }}>
        <div className="container">
          <motion.h2 className="ek-about-heading" {...fadeUp()}>
            What we care about
          </motion.h2>
          <div className="ek-about-values">
            {VALUES.map((v, idx) => (
              <motion.div
                key={v.title}
                className="ek-about-value"
                {...(idx % 2 === 0 ? slideLeft(idx * 0.06) : slideRight(idx * 0.06))}
              >
                <h3>{v.title}</h3>
                <p>{v.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Celebrations photo gallery */}
      <section className="ek-about-section" style={{ background: "var(--soft)" }}>
        <div className="container">
          <motion.div {...fadeUp()}>
            <h2 className="ek-about-heading">Every celebration, all in one place</h2>
            <p className="ek-about-lede">
              From intimate home ceremonies to grand multi-day weddings, Event Karya brings the right venues, caterers, decorators, and artists together.
            </p>
          </motion.div>
          <div className="ek-about-celeb-grid">
            {CELEBRATIONS.map((c, idx) => (
              <motion.div
                key={c.title}
                {...(idx % 2 === 0 ? slideLeft(idx * 0.05) : slideRight(idx * 0.05))}
              >
                <Link to={c.to} className="ek-about-celeb-card">
                  <img src={c.img} alt={c.title} loading="lazy" />
                  <span className="ek-about-celeb-copy">
                    <strong>{c.title}</strong>
                    <span>{c.desc}</span>
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="ek-about-cta">
        <motion.div className="container" {...fadeUp()}>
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
        </motion.div>
      </section>
    </main>
  );
}
