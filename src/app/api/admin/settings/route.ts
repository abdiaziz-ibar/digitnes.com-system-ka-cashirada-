import { z } from "zod";
import { route, ok, jsonBody } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/settings";
import { logActivity } from "@/lib/activity";

const schema = z.object({
  watermark: z.boolean().optional(),
  blockRightClick: z.boolean().optional(),
  maxAttempts: z.number().int().min(3).max(20).optional(),
  lockMinutes: z.number().int().min(1).max(1440).optional(),
  storageLimitGb: z.number().int().min(1).max(100000).optional(),
});

export const GET = route(async (req) => {
  await requireAdmin(req);
  return ok(await getSettings());
});

export const PUT = route(async (req) => {
  const a = await requireAdmin(req, "ADMIN");
  const patch = schema.parse(await jsonBody(req));
  await saveSettings(patch);
  await logActivity("SETTINGS_CHANGED", { req, adminId: a.id, meta: patch });
  return ok();
});
