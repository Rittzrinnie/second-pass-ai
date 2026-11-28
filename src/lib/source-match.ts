export type SourceFile = { path: string; content: string };

export type SourceMatch = {
  path: string;
  score: number;
  confidence: "high" | "low";
  reasons: string[];
};

function tokens(value: string): string[] {
  return [...value.matchAll(/[A-Za-z][A-Za-z0-9_-]{2,}/g)].map((match) => match[0]).filter((token) => token.length < 40);
}

export function rankSourceFiles(
  files: SourceFile[],
  issue: { selector: string; html: string },
): SourceMatch[] {
  const classes = tokens(`${issue.selector} ${issue.html}`).filter((token) =>
    /class|btn|pay|product|error|checkout|label|input/i.test(token) || issue.selector.includes(token),
  );
  const text = issue.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const ranked = files.map((file) => {
    let score = 0;
    const reasons: string[] = [];
    for (const token of classes) {
      if (file.content.includes(token)) {
        score += 4;
        reasons.push(token);
      }
    }
    if (text.length > 3 && file.content.includes(text.slice(0, 80))) {
      score += 10;
      reasons.push("text");
    }
    const base = file.path.split("/").pop() || "";
    if (classes.some((token) => base.toLowerCase().includes(token.toLowerCase()))) score += 2;
    return { path: file.path, score, confidence: "low" as "high" | "low", reasons };
  });
  ranked.sort((a, b) => b.score - a.score);
  if (ranked[0] && ranked[0].score >= 8 && ranked[0].score - (ranked[1]?.score ?? 0) >= 3) {
    ranked[0].confidence = "high";
  }
  return ranked.filter((item) => item.score > 0);
}
