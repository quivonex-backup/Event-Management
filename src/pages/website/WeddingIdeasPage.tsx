import { Link, useSearchParams } from "react-router-dom";
import mandap from "../../assets/sky-mandap.jpg";
import palace from "../../assets/sky-palace.jpg";
import wedding from "../../assets/sky-wedding.jpg";
import mountains from "../../assets/sky-mountains.jpg";
import flowers from "../../assets/sky-planning.jpg";
import reception from "../../assets/sky-reception.jpg";
import { Breadcrumbs } from "../../components/ui/PlatformUI";
import { MotionSection, TiltCard } from "../../components/ui/MotionPrimitives";
import "./wedding-tools.css";

const ideas = [
  { image: mandap, title: "Lakeside mandap", tip: "Frame the water with light drapes and leave the centre open for the view.", to: "/services?search=decor", action: "Find decorators" },
  { image: palace, title: "Palace courtyard", tip: "Use parasols for shaded seating and repeat the fabric pattern on table linens.", to: "/venues", action: "Browse venues" },
  { image: wedding, title: "Beach ceremony", tip: "Share a shot list with your photographer and plan portraits around the changing light.", to: "/services?search=photography", action: "Find photographers" },
  { image: mountains, title: "Mountain wedding", tip: "Ask about guest transport, accessible paths and an indoor backup before reserving the venue.", to: "/venues", action: "Explore venues" },
  { image: flowers, title: "Seasonal flowers", tip: "Choose two main colours and ask your florist which local flowers will be in season.", to: "/services?search=floral", action: "Find floral services" },
  { image: reception, title: "Outdoor reception", tip: "Keep centrepieces low so guests can talk across the table. Confirm space for serving dishes.", to: "/services?search=catering", action: "Find caterers" },
];

export default function WeddingIdeasPage() {
  const [params, setParams] = useSearchParams();
  const destination = params.get("style") === "destination";
  return (
    <section className="container ek-page wedding-tools">
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Wedding ideas" }]} />
      <header className="wedding-tools-head">
        <span className="badge badge-gold">Celebration inspiration</span>
        <h1>Wedding ideas</h1>
        <p className="text-muted">Explore these illustrated concepts and find suppliers for your celebration.</p>
      </header>
      <div className="wedding-options" role="group" aria-label="Filter wedding ideas">
        <button type="button" className="btn btn-secondary btn-sm" aria-pressed={!destination} onClick={() => setParams({})}>All ideas</button>
        <button type="button" className="btn btn-secondary btn-sm" aria-pressed={destination} onClick={() => setParams({ style: "destination" })}>Destination weddings</button>
      </div>
      <div className="ideas-grid">
        {(destination ? ideas.slice(0, 4) : ideas).map((idea, index) => (
          <MotionSection key={idea.title} delay={Math.min(index * 0.05, 0.2)}>
            <TiltCard maxTilt={3} style={{ height: "100%" }}>
              <article className="card">
                <div className="ideas-media">
                  <img src={idea.image} alt={idea.title} loading="lazy" />
                </div>
                <h2>{idea.title}</h2>
                <p>{idea.tip}</p>
                <Link className="btn btn-secondary btn-sm" to={idea.to}>{idea.action} →</Link>
              </article>
            </TiltCard>
          </MotionSection>
        ))}
      </div>
    </section>
  );
}
