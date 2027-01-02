import { run } from "../../../lib/aviation/python";
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  try {
    const items = await req.json();
    if (
      !Array.isArray(items) ||
      items.length > 512 ||
      !items.every((t) => typeof t === "string" && t.length <= 3000)
    )
      return new Response(null, { status: 400 });
    return new Response(
      await run("encode", Buffer.from(JSON.stringify(items))),
      {
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
