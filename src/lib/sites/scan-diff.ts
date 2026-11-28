export type Diffable = { ruleId: string; selector: string };

export function issueKey(issue: Diffable): string {
  return `${issue.ruleId}@@${issue.selector}`;
}

export function diffIssues<T extends Diffable>(previous: T[] | null, current: T[]) {
  if (!previous) {
    return { added: current, fixed: [] as T[], returning: [] as T[], firstScan: true };
  }
  const prevKeys = new Set(previous.map(issueKey));
  const currKeys = new Set(current.map(issueKey));
  return {
    added: current.filter((issue) => !prevKeys.has(issueKey(issue))),
    fixed: previous.filter((issue) => !currKeys.has(issueKey(issue))),
    returning: current.filter((issue) => prevKeys.has(issueKey(issue))),
    firstScan: false,
  };
}
