import { searchBrowseListings, type PublicListingCard } from "./platform";
import { locationHeading } from "../lib/locationRates";

type Filters = Parameters<typeof searchBrowseListings>[0];

// Reuse a complete first page when changing keywords or venue types.
let recent: { key: string; rows: PublicListingCard[]; until: number } | undefined;

// Public search indexes description text, but its cards omit the description.
// Combine services with optional pricing and previously published venue listings.
export async function searchVenueListings(filters: Filters, legacyIds: number[], venueType = "") {
  const { page = 1, page_size = 12, search, ...scope } = filters;
  const priced = { ...scope, search: locationHeading + "\nVenue:" };
  const ids = legacyIds.filter(id => !scope.category_id || scope.category_id === id);
  const key = JSON.stringify(priced);
  if (!ids.length && !search && !venueType) {
    const result = await searchBrowseListings({ ...priced, page, page_size });
    if (page === 1 && result.results.length === result.count) {
      recent = { key, rows: result.results, until: Date.now() + 30000 };
    }
    return result;
  }

  async function collect(query: Filters) {
    const rows: PublicListingCard[] = [];
    for (let i = 1; ; i++) {
      const batch = await searchBrowseListings({ ...query, page: i, page_size: 50 });
      rows.push(...batch.results);
      if (!batch.results.length || i >= batch.total_pages) return rows;
    }
  }

  const [services, legacy, matches, types] = await Promise.all([
    recent?.key === key && recent.until > Date.now() ? recent.rows : collect(priced),
    Promise.all(ids.map(category_id => collect({ ...scope, category_id, search }))),
    search ? collect({ ...scope, search }) : undefined,
    venueType ? collect({ ...scope, search: venueType }) : undefined,
  ]);
  const matchingIds = matches && new Set(matches.map(row => row.id));
  const rows = new Map<number, PublicListingCard>();
  for (const row of services) {
    if (!matchingIds || matchingIds.has(row.id)) rows.set(row.id, row);
  }
  for (const row of legacy.flat()) rows.set(row.id, row);
  const typeIds = types && new Set(types.map(row => row.id));
  const sorted = [...rows.values()].filter(row => !typeIds || typeIds.has(row.id)).sort((a, b) => {
    if (scope.sort === "price_low") return Number(a.price) - Number(b.price);
    if (scope.sort === "price_high") return Number(b.price) - Number(a.price);
    return b.id - a.id;
  });
  return { results: sorted.slice((page - 1) * page_size, page * page_size),
    count: sorted.length, total_pages: Math.ceil(sorted.length / page_size), page, page_size };
}
