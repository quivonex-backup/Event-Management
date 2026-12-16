export function matchesBusinessCity(businessCity: string | null | undefined, city: string) {
  return businessCity?.trim().toLowerCase() === city.trim().toLowerCase();
}

export function isVenueCategory(name: string): boolean {
  return /\b(?:venues?|halls?|resorts?|banquets?|lawns?|farmhouses?|hotels?)\b/i.test(name);
}

export const VENUE_SEARCH_TYPES = [
  { label: "Banquet Halls", search: "banquet" },
  { label: "Gardens & Lawns", search: "lawn" },
  { label: "Wedding Resorts", search: "resort" },
  { label: "Party Halls", search: "party hall" },
  { label: "Destination Venues", search: "destination" },
  { label: "Hotels", search: "hotel" },
];
