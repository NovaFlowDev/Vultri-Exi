/** Comment-strip and line helpers shared by AST and heuristic scanners. */

export function stripComments(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];

    if (ch === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i += 1;
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      out += "  ";
      i += 2;
      while (i < source.length) {
        if (source[i] === "\n") {
          out += "\n";
          i += 1;
          continue;
        }
        if (source[i] === "*" && source[i + 1] === "/") {
          out += "  ";
          i += 2;
          break;
        }
        out += " ";
        i += 1;
      }
      continue;
    }

    out += ch;
    i += 1;
  }
  return out;
}

export function lineContext(source: string, line: number, pad = 2): string {
  const lines = source.split(/\r?\n/);
  const start = Math.max(1, line - pad);
  const end = Math.min(lines.length, line + pad);
  return lines
    .slice(start - 1, end)
    .map((text, i) => `${String(start + i).padStart(4, " ")} | ${text}`)
    .join("\n");
}

export function dedupeFindings<T extends { kind: string; functionName: string; swcId?: string }>(findings: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const f of findings) {
    const key = `${f.kind}:${f.functionName}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
  }
  return out.sort(
    (a, b) => a.functionName.localeCompare(b.functionName) || (a.swcId ?? "").localeCompare(b.swcId ?? ""),
  );
}
