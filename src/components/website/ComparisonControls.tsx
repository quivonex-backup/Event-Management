import { Link } from "react-router-dom";
import type { PublicListingCard } from "../../api/platform";
import { useComparison } from "../../context/useComparison";

export function ComparisonLinks() {
  const { listings } = useComparison();
  const categories = new Map(listings.map(row => [row.category.id, row.category.name]));
  return <>{Array.from(categories, ([id, name]) => (
    <Link key={id} to={`/compare?category=${id}`} className="btn btn-secondary btn-sm">
      Compare {name} ({listings.filter(row => row.category.id === id).length})
    </Link>
  ))}</>;
}

export function CompareToggle({ listing }: { listing: PublicListingCard }) {
  const { listings, toggle } = useComparison();
  const group = listings.filter(row => row.category.id === listing.category.id);
  const selected = group.some(row => row.id === listing.id);
  return (
    <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap", alignItems: "center" }}>
      <button
        type="button"
        className="btn btn-secondary btn-sm"
        aria-pressed={selected}
        onClick={() => toggle(listing)}
        style={
          selected
            ? { background: "var(--primary)", color: "#fff", borderColor: "var(--primary)" }
            : undefined
        }
      >
        {selected ? "✓ In Compare" : "+ Compare"}
      </button>
      {selected && group.length >= 2 && (
        <Link className="btn btn-secondary btn-sm" to={`/compare?category=${listing.category.id}`}>
          View ({group.length}) →
        </Link>
      )}
    </div>
  );
}
