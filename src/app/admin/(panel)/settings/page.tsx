import { db } from "@/lib/db";
import { getAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { diskUsage } from "@/lib/storage";
import { env } from "@/lib/env";
import { PageHead } from "@/components/admin-shell";
import SettingsView from "./settings-view";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const me = await getAdmin();
  const [settings, admins, disk] = await Promise.all([
    getSettings(),
    db.admin.findMany({ orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, disabled: true, lastLoginAt: true } }),
    diskUsage().catch(() => 0),
  ]);
  return (
    <>
      <PageHead title="Settings" sub="Account, administrators, storage and security." />
      <SettingsView
        me={{ id: me!.id, role: me!.role }}
        settings={settings}
        admins={admins.map((a) => ({ ...a, lastLoginAt: a.lastLoginAt?.toISOString() ?? null }))}
        disk={disk}
        limits={{ zipMb: Math.round(env.maxZipBytes / 1048576), uncompressedMb: Math.round(env.maxUncompressedBytes / 1048576), fileMb: Math.round(env.maxFileBytes / 1048576), entries: env.maxEntries, ratio: env.maxRatio, adminMin: Math.round(env.adminSessionMs / 60000), studentMin: Math.round(env.studentSessionMs / 60000), clam: env.clam }}
      />
    </>
  );
}
