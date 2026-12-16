export const emptyVenue = { type: "", setting: "", capacity: "", address: "" };
export type VenueDetails = typeof emptyVenue & { veg?: string; nonVeg?: string; rental?: string };

export const venueUnits: Record<string, string> = {
  PER_EVENT: "Venue hire per event",
  PER_DAY: "Venue hire per day",
  PER_HOUR: "Venue hire per hour",
  PER_PLATE: "Starting price per plate",
  PER_PACKAGE: "Venue package",
};

export const venueRates = [
  ["veg", "Vegetarian per plate"],
  ["nonVeg", "Non-vegetarian per plate"],
  ["rental", "Venue hire per event"],
] as const;

export function validVenueRate(value: string) {
  return /^\d+(?:\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value)) && Number(value) > 0;
}

export function venueReady(venue: VenueDetails) {
  const guests = Number(venue.capacity);
  return Boolean(venue.type.trim() && venue.setting && venue.address.trim() && Number.isSafeInteger(guests) && guests > 0);
}

// Listing drafts and published cards share a plain-text description in the API.
export function describeVenue(description: string, venue: VenueDetails) {
  const block = [
    "Venue details",
    "Venue type: " + venue.type,
    "Setting: " + venue.setting,
    "Guest capacity: " + venue.capacity,
    "Address: " + venue.address.trim(),
    ...venueRates.flatMap(([key, label]) => venue[key] ? [label + ": ₹" + venue[key]] : []),
  ].join("\n");
  return [description.trim(), block].filter(Boolean).join("\n\n");
}

export function readVenue(description: string): { description: string; venue: VenueDetails } {
  const text = description.replace(/\r\n/g, "\n");
  const match = /(?:^|\n\n)Venue details\nVenue type: (.*)\nSetting: (.*)\nGuest capacity: (.*)\nAddress: ?(.*)((?:\n[^\n]+: ₹[\d.]+)*)$/.exec(text);
  if (!match) return { description, venue: emptyVenue };
  const [, type, setting, capacity, address] = match;
  const venue: VenueDetails = { type, setting, capacity, address };
  for (const line of match[5].split("\n").filter(Boolean)) {
    const [label, amount] = line.split(": ₹");
    const rate = venueRates.find(([, name]) => name === label);
    if (!rate || !validVenueRate(amount)) return { description, venue: emptyVenue };
    venue[rate[0]] = amount;
  }
  return { description: text.slice(0, match.index), venue };
}
