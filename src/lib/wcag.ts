export const WCAG_NAMES: Record<string, { name: string; level: "A" | "AA" | "AAA" }> = {
  "1.1.1": { name: "Non-text Content", level: "A" },
  "1.3.1": { name: "Info and Relationships", level: "A" },
  "1.4.3": { name: "Contrast (Minimum)", level: "AA" },
  "1.4.11": { name: "Non-text Contrast", level: "AA" },
  "2.1.1": { name: "Keyboard", level: "A" },
  "2.4.7": { name: "Focus Visible", level: "AA" },
  "3.3.1": { name: "Error Identification", level: "A" },
  "3.3.2": { name: "Labels or Instructions", level: "A" },
  "4.1.2": { name: "Name, Role, Value", level: "A" },
};

export function wcagFromTags(tags: string[]): string[] {
  const found = new Set<string>();
  for (const tag of tags) {
    const match = /^wcag(\d)(\d)(\d+)$/.exec(tag);
    if (match) found.add(`${match[1]}.${match[2]}.${match[3]}`);
  }
  return [...found];
}

export function formatCriterion(id: string): string {
  const known = WCAG_NAMES[id];
  if (!known) return `${id}`;
  return `${id} ${known.name} (Level ${known.level})`;
}
