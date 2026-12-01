import { route, ok } from "@/lib/api";
import { requireAdmin, destroyAdminSession } from "@/lib/auth";
import { logActivity } from "@/lib/activity";

export const POST = route(async (req) => {
  const a = await requireAdmin(req);
  await logActivity("ADMIN_LOGOUT", { req, adminId: a.id });
  await destroyAdminSession();
  return ok();
});
