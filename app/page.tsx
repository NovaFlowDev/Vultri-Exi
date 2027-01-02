import { readFileSync } from "node:fs";
import { join } from "node:path";
import { csv, normalize } from "../lib/aviation/engine";
import Workspace from "./components/Workspace";

export default function Home() {
  const example = readFileSync(
    join(process.cwd(), "public/synthetic-reports.csv"),
    "utf8",
  );
  return (
    <Workspace
      demo={normalize(
        csv(example).map((r) => ({
          ...r,
          source: "synthetic-reports.csv",
          type: "synthetic",
        })),
      )}
    />
  );
}
