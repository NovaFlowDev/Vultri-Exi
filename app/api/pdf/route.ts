import { run } from "../../../lib/aviation/python";
export async function POST(req: Request) {
  if (Number(req.headers.get("content-length")) > 12000000)
    return new Response(null, { status: 413 });
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > 12000000 || data.subarray(0, 5).toString() !== "%PDF-")
    return new Response(null, { status: 400 });
  try {
    return new Response(await run("pdf", data), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new Response(null, { status: 422 });
  }
}
