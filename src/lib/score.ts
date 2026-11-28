const WEIGHT = { critical: 15, serious: 8, moderate: 3, minor: 1 };

export function screeningScore(issues: { severity: keyof typeof WEIGHT }[]): number {
  const penalty = issues.reduce((sum, issue) => sum + (WEIGHT[issue.severity] ?? 3), 0);
  return Math.max(0, 100 - penalty);
}
