import type { Dataset } from "./engine";
import type { Decision, Label } from "./pairs";
import type { Reviews } from "./review";
export type Feedback = {
  decision: Decision;
  time: string;
  action: string;
  label?: Label;
  note: string;
  engineer: string;
  aircraft: string[];
  type: string;
};
export type Snapshot = {
  workspace: string;
  data: Dataset;
  reviews: Reviews;
  feedback: Feedback[];
  audit: string[];
};

import { serialize, unpack } from "./snapshot";

async function request(path = "", body?: string) {
  const response = await fetch("/api/snapshots" + path, {
    method: body ? "POST" : "GET",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Aviation-Archive": "1" },
    body,
  });
  if (!response.ok)
    throw new Error(
      response.status === 503
        ? "PostgreSQL unavailable. Check the server connection."
        : response.status === 413
          ? "Snapshot exceeds the server size limit."
          : "Snapshot could not be processed.",
    );
  return response.json();
}

export async function archive(
  snapshot: Snapshot,
  origin?: string,
): Promise<string> {
  return (
    await request("", JSON.stringify({ snapshot: serialize(snapshot), origin }))
  ).id;
}
export async function snapshots(): Promise<string[]> {
  return (await request()).ids;
}
export async function restore(id: string): Promise<Snapshot> {
  return unpack(await request("?id=" + encodeURIComponent(id)));
}
