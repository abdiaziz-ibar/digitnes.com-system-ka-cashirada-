import QRCode from "qrcode";
import { db } from "@/lib/db";
import { route } from "@/lib/api";
import { HttpError, requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";

type Ctx = { params: Promise<{ id: string }> };

/** QR encodes only the access URL (random token). It never contains the password. */
export const GET = route<Ctx>(async (req, { params }) => {
  await requireAdmin(req);
  const { id } = await params;
  const g = await db.accessGrant.findUnique({ where: { id } });
  if (!g) throw new HttpError(404, "Access not found");
  const svg = await QRCode.toString(`${env.appUrl}/a/${g.token}`, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b1f4b", light: "#ffffff" } });
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "private, no-store" } });
});
