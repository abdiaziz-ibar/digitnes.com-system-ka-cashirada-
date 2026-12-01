import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import AdminShell from "@/components/admin-shell";

export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  const [zips, files, s] = await Promise.all([db.zipUpload.aggregate({ _sum: { sizeBytes: true } }), db.courseFile.aggregate({ _sum: { sizeBytes: true } }), getSettings()]);
  const used = Number(zips._sum.sizeBytes ?? 0) + Number(files._sum.sizeBytes ?? 0);
  return (
    <AdminShell admin={{ name: admin.name, email: admin.email, role: admin.role }} csrf={admin.csrf} storage={{ used, limit: s.storageLimitGb * 1073741824 }}>
      {children}
    </AdminShell>
  );
}
