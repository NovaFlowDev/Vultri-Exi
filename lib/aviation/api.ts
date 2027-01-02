import { analyze, csv, MAX_BYTES, normalize, ValidationError } from "./engine";
import { exportReview, validateReviews } from "./review";

const operations = [
  "scan",
  "validate",
  "recurring",
  "fleet",
  "history",
  "export",
];
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function error(status: number, code: string, message: string) {
  return Response.json({ error: message, code }, { status, headers });
}

async function readBody(request: Request) {
  const reader = request.body?.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let text = "";
  if (reader) {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
  }
  return text + decoder.decode();
}

export async function handleRequest(request: Request, operation: string) {
  if (!operations.includes(operation))
    return error(404, "unknown_operation", "Unknown operation.");
  const origin = request.headers.get("origin");
  // Next can normalize the loopback name in request.url. Compare the origin
  // with the actual Host header, retaining both scheme and port checks.
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (origin && origin !== url.protocol + "//" + host)
    return error(403, "origin", "Use the same origin.");
  const type = request.headers
    .get("content-type")
    ?.split(";")[0]
    .trim()
    .toLowerCase();
  if (type !== "application/json")
    return error(415, "media_type", "Use application/json.");
  const tooLarge = () => error(413, "size", "Limit requests to 2 MB.");
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    return tooLarge();
  let body: Record<string, unknown>;
  try {
    const text = await readBody(request);
    if (text === null) return tooLarge();
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return error(422, "input", "Expected a JSON object.");
    body = parsed;
  } catch {
    return error(400, "json", "Expected UTF-8 JSON.");
  }

  try {
    if (
      body.csv !== undefined &&
      (body.reports !== undefined || typeof body.csv !== "string")
    )
      throw new ValidationError("Supply either CSV text or a reports array.");
    const input = typeof body.csv === "string" ? csv(body.csv) : body.reports;
    const send = (value: unknown) => Response.json(value, { headers });
    if (operation === "validate") return send(normalize(input));
    const result = analyze(input, body.days);
    const { start, end, days, warnings, model, notice, uniqueRecords } = result;
    const meta = { start, end, days, warnings, model, notice, uniqueRecords };
    switch (operation) {
      case "recurring":
        return send({
          ...meta,
          groups: result.groups.filter((g) => g.kind === "repeat"),
        });
      case "fleet":
        return send({ ...meta, fleet: result.fleet });
      case "history": {
        if (
          typeof body.aircraft !== "string" ||
          !/^[a-z0-9][a-z0-9._/-]{0,47}$/i.test(body.aircraft.trim())
        )
          throw new ValidationError("Supply an aircraft identifier.");
        const aircraft = body.aircraft.trim().toUpperCase();
        return send({
          ...meta,
          aircraft,
          reports: result.reports.filter((r) => r.aircraft === aircraft),
        });
      }
      case "export": {
        const data = normalize(input);
        const reviews = validateReviews(data, body.assessments);
        return Response.json(exportReview("imported", data, result, reviews), {
          headers: {
            ...headers,
            "Content-Disposition":
              "attachment; filename=vult-exi-review-" + end + ".json",
          },
        });
      }
      default:
        return send(result);
    }
  } catch (cause) {
    if (cause instanceof ValidationError)
      return error(422, "validation", cause.message);
    return error(500, "internal", "Could not complete maintenance analysis.");
  }
}
