function lineClass(line: string): string {
  if (line.startsWith("+") && !line.startsWith("+++")) return "diff-add";
  if (line.startsWith("-") && !line.startsWith("---")) return "diff-del";
  return "";
}

export function DiffView({ diff, label }: { diff: string; label: string }) {
  const lines = diff.split("\n");
  return (
    <div className="diff">
      <p className="sr-only">
        Unified diff. Lines that start with a minus are the current code. Lines that start with a plus are the proposed code.
      </p>
      <pre tabIndex={0} aria-label={label}>
        {lines.map((line, index) => (
          <span key={`${index}-${line.slice(0, 12)}`} className={lineClass(line)}>
            {line.length ? line : " "}
            {"\n"}
          </span>
        ))}
      </pre>
    </div>
  );
}
