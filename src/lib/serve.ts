import { Readable } from "node:stream";
import { openRead, statKey } from "./storage";

/** Stream a private file with HTTP Range support. Always inline, never cacheable, never sniffed. */
export async function serveStored(req: Request, key: string, mime: string, extra: Record<string, string> = {}) {
  const st = await statKey(key);
  const size = st.size;
  const headers: Record<string, string> = {
    "Content-Type": mime,
    "Content-Disposition": "inline",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store, max-age=0",
    "Accept-Ranges": "bytes",
    "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
    ...extra,
  };
  const range = req.headers.get("range");
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m) {
      let start = m[1] ? parseInt(m[1], 10) : NaN;
      let end = m[2] ? parseInt(m[2], 10) : NaN;
      if (Number.isNaN(start)) { start = Math.max(0, size - end); end = size - 1; }
      else if (Number.isNaN(end) || end >= size) end = size - 1;
      if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      const body = Readable.toWeb(openRead(key, { start, end })) as ReadableStream;
      return new Response(body, { status: 206, headers: { ...headers, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}` } });
    }
  }
  const body = Readable.toWeb(openRead(key)) as ReadableStream;
  return new Response(body, { status: 200, headers: { ...headers, "Content-Length": String(size) } });
}
