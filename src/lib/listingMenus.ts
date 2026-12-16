export type ListingMenu = { name: string; price: string; items: string };

// The listing API accepts one base price. Keep additional menus readable in its description.
export function describeMenus(description: string, menus: ListingMenu[]) {
  if (!menus.length) return description;
  const rows = menus.map(menu =>
    menu.name.trim() + " — ₹" + menu.price + " per plate" + (menu.items.trim() ? "\nIncludes: " + menu.items.trim() : "")
  );
  return ["Menu pricing\n" + rows.join("\n"), description].filter(Boolean).join("\n\n");
}

export function readMenus(description: string): { menus: ListingMenu[]; description: string } {
  const original = { menus: [], description };
  const parts = description.replace(/\r\n/g, "\n").split("\n\n");
  const lines = parts[0].split("\n");
  if (lines.shift() !== "Menu pricing" || !lines.length) return original;
  const menus: ListingMenu[] = [];
  for (let i = 0; i < lines.length; i++) {
    const match = /^(.+) — ₹(\d+(?:\.\d{1,2})?) per plate$/.exec(lines[i]);
    if (!match) return original;
    const items = lines[i + 1]?.startsWith("Includes: ") ? lines[++i].slice(10) : "";
    menus.push({ name: match[1], price: match[2], items });
  }
  return { menus, description: parts.slice(1).join("\n\n") };
}
