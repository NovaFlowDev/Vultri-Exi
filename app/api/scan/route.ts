import { handleRequest } from "../../../lib/aviation/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export function POST(request: Request) {
  return handleRequest(request, "scan");
}
