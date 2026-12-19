import type { CustomerRequestItem } from "../api/platform";

export function rankedListings(item: CustomerRequestItem) {
  const ranked = [...(item.supplier_preferences ?? [])].sort((a, b) => a.priority - b.priority);
  return ranked.length ? ranked.map(p => p.listing) : item.preferred_listing ? [item.preferred_listing] : [];
}

export function matchDraftItems<T extends { categoryId: number; listingId?: number }>(
  saved: CustomerRequestItem[], selected: T[],
) {
  const remaining = [...saved];
  function take(item: T, exact: boolean) {
    const index = remaining.findIndex(row => row.category.id === item.categoryId &&
      (!exact || rankedListings(row)[0]?.id === item.listingId));
    return index < 0 ? undefined : remaining.splice(index, 1)[0];
  }
  // Reserve exact matches before reusing rows for changed suppliers.
  const pairs = selected.map(item => ({ item, existing: take(item, true) }));
  for (const pair of pairs) {
    if (!pair.existing && pair.item.listingId) pair.existing = take(pair.item, false);
  }
  return { pairs, remaining };
}

export function listingFields(ids: number[] | undefined) {
  if (!ids?.length) return {};
  return ids.length === 1 ? { preferred_listing_id: ids[0] } : { preferred_listing_ids: ids };
}

type Selection = { listingId?: number; backups?: { id: number; title: string }[] };
type ServiceArea = { serves_all_cities?: boolean; cities?: { id: number; name: string }[] };

export async function firstUnavailable<T extends Selection>(
  items: T[], cityId: number, lookup: (id: number) => Promise<ServiceArea | null | undefined>,
) {
  const checked = new Set<number>();
  for (const item of items) {
    if (!item.listingId) continue;
    for (const backup of [undefined, ...(item.backups ?? [])]) {
      const id = backup?.id ?? item.listingId;
      if (checked.has(id)) continue;
      checked.add(id);
      const listing = await lookup(id);
      if (listing === undefined) return;
      if (!listing || (!listing.serves_all_cities && listing.cities && !listing.cities.some(city => city.id === cityId))) {
        return { item, backup, cities: listing?.cities ?? [] };
      }
    }
  }
}
