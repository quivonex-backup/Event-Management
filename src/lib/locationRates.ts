export const locationHeading = "Venue pricing";

export type LocationRate = { name: string; inside: string; outside: string };

// Keep the rates readable for clients that only display the listing description.
export function describeLocations(description: string, rates: LocationRate[]) {
  if (!rates.length) return description;
  const rows = rates.map(row => [
    "Venue: " + row.name.trim(),
    row.inside && "Inside: ₹" + row.inside,
    row.outside && "Outside: ₹" + row.outside,
  ].filter(Boolean).join("\n"));
  return [locationHeading + "\n" + rows.join("\n"), description].filter(Boolean).join("\n\n");
}

export function readLocations(description: string): { rates: LocationRate[]; description: string } {
  const original = { rates: [], description };
  const [block, ...rest] = description.replace(/\r\n/g, "\n").split("\n\n");
  if (!block.startsWith(locationHeading + "\nVenue: ")) return original;
  const rates: LocationRate[] = [];
  for (const entry of block.split("\nVenue: ").slice(1)) {
    const match = /^([^\n]+)(?:\nInside: ₹(\d+(?:\.\d{1,2})?))?(?:\nOutside: ₹(\d+(?:\.\d{1,2})?))?$/.exec(entry);
    if (!match || !(match[2] || match[3])) return original;
    rates.push({ name: match[1], inside: match[2] || "", outside: match[3] || "" });
  }
  return { rates, description: rest.join("\n\n") };
}
