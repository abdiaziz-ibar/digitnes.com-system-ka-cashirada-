import fs from "node:fs";
import maxmind, { type CityResponse, type Reader } from "maxmind";
import { env } from "./env";

type HeaderLike = { get(name: string): string | null };

export function clientIp(h: HeaderLike): string {
  if (env.trustProxy) {
    const xff = h.get("x-forwarded-for");
    if (xff) return xff.split(",")[0].trim();
    const real = h.get("x-real-ip");
    if (real) return real.trim();
  }
  return "0.0.0.0";
}

export function parseUA(ua: string | null | undefined) {
  const s = ua ?? "";
  let os = "Unknown";
  if (/iPhone|iPad|iPod/.test(s)) os = "iOS";
  else if (/Android/.test(s)) os = "Android";
  else if (/Windows/.test(s)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(s)) os = "macOS";
  else if (/CrOS/.test(s)) os = "ChromeOS";
  else if (/Linux/.test(s)) os = "Linux";
  let browser = "Browser";
  if (/Edg\//.test(s)) browser = "Edge";
  else if (/OPR\/|Opera/.test(s)) browser = "Opera";
  else if (/Firefox\//.test(s)) browser = "Firefox";
  else if (/Chrome\/|CriOS/.test(s)) browser = "Chrome";
  else if (/Safari\//.test(s)) browser = "Safari";
  return `${os} · ${browser}`;
}

/**
 * Approximate location from the client IP.
 * Order: CDN headers (Cloudflare) → local MaxMind GeoLite2-City database (GEOIP_DB path) → unknown.
 * The IP never leaves the server.
 */
let reader: Promise<Reader<CityResponse> | null> | null = null;
function getReader() {
  const file = process.env.GEOIP_DB;
  if (!reader) reader = file && fs.existsSync(file) ? maxmind.open<CityResponse>(file).catch(() => null) : Promise.resolve(null);
  return reader;
}

export async function geoLookup(ip: string, h?: HeaderLike): Promise<{ country: string | null; city: string | null }> {
  const cfCountry = h?.get("cf-ipcountry");
  if (cfCountry && cfCountry !== "XX") return { country: cfCountry, city: h?.get("cf-ipcity") ?? null };
  if (!ip || ip === "0.0.0.0" || /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1|fc|fd)/i.test(ip)) return { country: null, city: "Local network" };
  try {
    const r = await getReader();
    const res = r?.get(ip);
    return { country: res?.country?.iso_code ?? null, city: res?.city?.names?.en ?? null };
  } catch {
    return { country: null, city: null };
  }
}

/** Reject cross-site state-changing requests (CSRF defence in depth on top of SameSite cookies). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    const o = new URL(origin);
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return o.host === host;
  } catch {
    return false;
  }
}
