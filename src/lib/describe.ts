export type LogRow = {
  type: string;
  holder?: string | null;
  admin?: string | null;
  course?: string | null;
  meta?: unknown;
};

const m = (meta: unknown, k: string) => (meta && typeof meta === "object" ? ((meta as Record<string, unknown>)[k] as string | undefined) : undefined);

export function describeActivity(l: LogRow): { text: string; tone: "info" | "ok" | "warn" | "bad" } {
  const who = l.holder ?? "A student";
  const course = l.course ? ` “${l.course}”` : "";
  switch (l.type) {
    case "UNLOCK_SUCCESS": return { text: `${who} unlocked${course}`, tone: "ok" };
    case "UNLOCK_FAILED": return { text: `Wrong password for ${l.holder ?? "an access link"}${course}`, tone: "warn" };
    case "UNLOCK_BLOCKED": return { text: `Too many wrong attempts — blocked${course}`, tone: "bad" };
    case "QR_SCANNED": return { text: `${who} opened the QR link${course}`, tone: "info" };
    case "FILE_OPENED": return { text: `${who} opened ${m(l.meta, "path") ?? "a lesson"}${course}`, tone: "info" };
    case "SUSPICIOUS": return { text: `Suspicious: ${m(l.meta, "reason") ?? "unusual activity"} (${who})`, tone: "bad" };
    case "ADMIN_LOGIN": return { text: `${l.admin ?? "Admin"} signed in`, tone: "info" };
    case "ADMIN_LOGIN_FAILED": return { text: `Failed admin sign-in for ${m(l.meta, "email") ?? "unknown"}`, tone: "warn" };
    case "ADMIN_LOGOUT": return { text: `${l.admin ?? "Admin"} signed out`, tone: "info" };
    case "COURSE_CREATED": return { text: `Course created: ${m(l.meta, "title") ?? course}`, tone: "ok" };
    case "COURSE_UPDATED": return { text: `Course updated${course}`, tone: "info" };
    case "COURSE_DELETED": return { text: `Course deleted: ${m(l.meta, "title") ?? ""}`, tone: "warn" };
    case "ZIP_UPLOADED": return { text: `ZIP uploaded${course} (${m(l.meta, "name") ?? ""})`, tone: "info" };
    case "ZIP_PROCESSED": return { text: `ZIP extracted${course}: ${m(l.meta, "files") ?? "?"} files`, tone: "ok" };
    case "ZIP_REJECTED": return { text: `ZIP rejected${course}: ${m(l.meta, "reason") ?? ""}`, tone: "bad" };
    case "GRANT_CREATED": return { text: `Access shared with ${m(l.meta, "holder") ?? who}${course}`, tone: "ok" };
    case "GRANT_UPDATED": return { text: `Access updated for ${who}${course}`, tone: "info" };
    case "GRANT_REVOKED": return { text: `Access revoked${l.holder ? ` for ${l.holder}` : ""}${course}`, tone: "warn" };
    case "SETTINGS_CHANGED": return { text: "Settings changed", tone: "info" };
    default: return { text: l.type, tone: "info" };
  }
}

export const TYPE_LABEL: Record<string, string> = {
  UNLOCK_SUCCESS: "Unlocked", UNLOCK_FAILED: "Wrong password", UNLOCK_BLOCKED: "Blocked", QR_SCANNED: "QR opened", FILE_OPENED: "File opened",
  SUSPICIOUS: "Suspicious", ADMIN_LOGIN: "Admin sign-in", ADMIN_LOGIN_FAILED: "Admin sign-in failed", ZIP_UPLOADED: "ZIP uploaded",
  ZIP_PROCESSED: "ZIP extracted", ZIP_REJECTED: "ZIP rejected", GRANT_CREATED: "Access shared", GRANT_UPDATED: "Access updated", GRANT_REVOKED: "Access revoked",
  COURSE_CREATED: "Course created", COURSE_UPDATED: "Course updated", COURSE_DELETED: "Course deleted", SETTINGS_CHANGED: "Settings",
  ADMIN_LOGOUT: "Admin sign-out",
};

const REGION = typeof Intl !== "undefined" ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export const countryName = (c: string | null | undefined) => { if (!c) return ""; try { return REGION?.of(c) ?? c; } catch { return c; } };
