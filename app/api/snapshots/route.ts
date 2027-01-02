import {
  getSnapshot,
  listSnapshots,
  saveSnapshot,
} from "../../../lib/aviation/postgres";
import { validated } from "../../../lib/aviation/snapshot";
import { ValidationError } from "../../../lib/aviation/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const limit = 128 * 1024 * 1024;
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
// No app login exists. Keep the archive on the same loopback origin as the workstation.
function allowed(req: Request) {
  const host = req.headers.get("host") || new URL(req.url).host;
  const origin = req.headers.get("origin");
  return (
    /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host) &&
    (!origin || origin === new URL(req.url).protocol + "//" + host) &&
    req.headers.get("x-aviation-archive") === "1" &&
    !["cross-site", "same-site"].includes(
      req.headers.get("sec-fetch-site") || "",
    )
  );
}
export async function GET(req: Request) {
  if (!allowed(req)) return json(null, 403);
  try {
    const id = new URL(req.url).searchParams.get("id");
    if (id === null) return json({ ids: await listSnapshots() });
    const value = await getSnapshot(id);
    return value ? json(value) : json(null, 404);
  } catch {
    return json(null, 503);
  }
}
export async function POST(req: Request) {
  if (!allowed(req)) return json(null, 403);
  if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
    return json(null, 415);
  if (Number(req.headers.get("content-length")) > limit) return json(null, 413);
  try {
    const reader = req.body?.getReader();
    if (!reader) return json(null, 400);
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) {
        await reader.cancel();
        return json(null, 413);
      }
      chunks.push(value);
    }
    const body = JSON.parse(
      new TextDecoder("utf8", { fatal: true }).decode(Buffer.concat(chunks)),
    );
    if (
      !body ||
      (body.origin !== undefined &&
        (typeof body.origin !== "string" || body.origin.length > 300))
    )
      return json(null, 400);
    const snapshot = validated(body.snapshot);
    return json({ id: await saveSnapshot(snapshot, body.origin) }, 201);
  } catch (e) {
    return json(
      null,
      e instanceof ValidationError ||
        e instanceof TypeError ||
        e instanceof SyntaxError
        ? 422
        : 503,
    );
  }
}
