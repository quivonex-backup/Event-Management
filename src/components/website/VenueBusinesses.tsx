import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { type PublicListingCard } from "../../api/platform";
import { searchVenueListings } from "../../api/venueListings";
import { sampleImage } from "../../lib/serviceImage";

type Props = {
  cityId?: number;
  stateId?: number;
  label: string;
  venueIds: number[];
  onSelect?: () => void;
};

export function VenueBusinesses({ cityId, stateId, label, venueIds, onSelect }: Props) {
  const [rows, setRows] = useState<PublicListingCard[]>();
  const [failed, setFailed] = useState(false);
  const ids = venueIds.join(",");

  useEffect(() => {
    let active = true;
    setRows(undefined);
    setFailed(false);
    async function load() {
      const result = await searchVenueListings(
        { city_id: cityId, state_id: stateId, page_size: 8 },
        ids ? ids.split(",").map(Number) : [],
      );
      if (active) setRows(result.results);
    }
    void load().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [cityId, stateId, ids, label]);

  if (failed) return <p role="status">Could not load businesses in {label}.</p>;
  if (!rows) return <p role="status">Finding businesses in {label}...</p>;
  if (!rows.length) return <p role="status">No businesses available in {label} yet.</p>;
  return (
    <section className="venue-businesses">
      <strong>Venue businesses in {label}</strong>
      {rows.slice(0, onSelect ? 4 : 8).map(row => (
        <Link key={row.id} to={"/services/" + row.id + "?state_id=" + (stateId || "") + "&city_id=" + (cityId || "")} onClick={onSelect}>
          <img
            src={row.cover?.file_url && row.cover.media_type !== "VIDEO" ? row.cover.file_url : sampleImage(row.category.name)}
            alt=""
            onError={(event) => {
              const fallback = sampleImage(row.category.name);
              if (event.currentTarget.src !== new URL(fallback, window.location.href).href) event.currentTarget.src = fallback;
            }}
          />
          <span>{row.business_name}<small>{row.title} · {label}</small></span>
        </Link>
      ))}
    </section>
  );
}
