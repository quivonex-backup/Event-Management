import { ComparisonContext } from "./useComparison";
import { useEffect, useState, type ReactNode } from "react";
import type { PublicListingCard } from "../api/platform";

const key = "event-karya.comparison.v1";

function loadSelections(): PublicListingCard[] {
  try {
    const rows = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    return Array.isArray(rows) ? rows.filter(row => row?.id && row.category?.id) : [];
  } catch {
    return [];
  }
}

export function ComparisonProvider({ children }: { children: ReactNode }) {
  const [listings, setListings] = useState(loadSelections);
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(listings));
    } catch {
      // Selection still works in memory when storage is unavailable.
    }
  }, [listings]);

  function toggle(listing: PublicListingCard) {
    setListings(rows => rows.some(row => row.id === listing.id)
      ? rows.filter(row => row.id !== listing.id)
      : [...rows, listing]);
  }

  function clear(category: number) {
    setListings(rows => rows.filter(row => row.category.id !== category));
  }

  return <ComparisonContext.Provider value={{ listings, toggle, clear }}>{children}</ComparisonContext.Provider>;
}
