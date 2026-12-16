import { createContext, useContext } from "react";
import type { PublicListingCard } from "../api/platform";

export const ComparisonContext = createContext<{
  listings: PublicListingCard[];
  toggle: (listing: PublicListingCard) => void;
  clear: (category: number) => void;
} | null>(null);

export function useComparison() {
  const context = useContext(ComparisonContext);
  if (!context) throw new Error("ComparisonProvider is missing.");
  return context;
}
