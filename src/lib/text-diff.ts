import { createTwoFilesPatch } from "diff";

function withTrailingNewline(value: string): string {
  return value.endsWith("\n") ? value : `${value}\n`;
}

export function unifiedDiff(filename: string, before: string, after: string): string {
  return createTwoFilesPatch(
    filename,
    filename,
    withTrailingNewline(before),
    withTrailingNewline(after),
    "",
    "",
    { context: 3 },
  );
}
