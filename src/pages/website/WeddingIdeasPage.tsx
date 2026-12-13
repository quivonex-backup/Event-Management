import { Link, useSearchParams } from "react-router-dom";
import mandap from "../../assets/sky-mandap.jpg";
import palace from "../../assets/sky-palace.jpg";
import wedding from "../../assets/sky-wedding.jpg";
import mountains from "../../assets/sky-mountains.jpg";
import flowers from "../../assets/sky-planning.jpg";
import reception from "../../assets/sky-reception.jpg";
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
      <h1>Wedding ideas</h1>
      <p>Explore these illustrated concepts and find suppliers for your celebration.</p>
      <div className="wedding-options">
        <button className="btn btn-secondary" aria-pressed={!destination} onClick={() => setParams({})}>All ideas</button>
        <button className="btn btn-secondary" aria-pressed={destination} onClick={() => setParams({ style: "destination" })}>Destination weddings</button>
      </div>
      <div className="ideas-grid">
        {(destination ? ideas.slice(0, 4) : ideas).map(idea => (
          <article className="card" key={idea.title}>
            <img src={idea.image} alt={idea.title} loading="lazy" />
            <h2>{idea.title}</h2>
            <p>{idea.tip}</p>
            <Link to={idea.to}>{idea.action} →</Link>
          </article>
        ))}
      </div>
    </section>
  );
}
