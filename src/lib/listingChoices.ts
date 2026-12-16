export type ListingChoice = { id?: number; name: string };

export function choiceIds(choices: ListingChoice[]) {
  return choices.flatMap(choice => choice.id === undefined ? [] : [choice.id]);
}

const sections = ["Additional event types", "Additional service cities"] as const;

export function describeChoices(description: string, events: ListingChoice[], cities: ListingChoice[]) {
  const lines = [events, cities].flatMap((choices, index) => {
    const names = choices.filter(choice => choice.id === undefined).map(choice => choice.name);
    return names.length ? [sections[index] + ": " + names.join(" • ")] : [];
  });
  return [description.trim(), lines.join("\n")].filter(Boolean).join("\n\n");
}

export function readChoices(description: string) {
  const parts = description.replace(/\r\n/g, "\n").split("\n\n");
  const lines = parts.at(-1)?.split("\n") ?? [];
  const groups: ListingChoice[][] = [[], []];
  if (lines.length && lines.every(line => sections.some(label => line.startsWith(label + ": ")))) {
    for (const line of lines) {
      const index = sections.findIndex(label => line.startsWith(label + ": "));
      groups[index].push(...line.slice(sections[index].length + 2).split(" • ").map(name => ({ name })));
    }
    parts.pop();
  }
  return { description: parts.join("\n\n"), events: groups[0], cities: groups[1] };
}
