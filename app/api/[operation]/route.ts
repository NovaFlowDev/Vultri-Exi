import { handleRequest } from "../../../lib/aviation/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request, context: { params: Promise<{ operation: string }> }) {
  const { operation } = await context.params;
  return handleRequest(request, operation);
}
