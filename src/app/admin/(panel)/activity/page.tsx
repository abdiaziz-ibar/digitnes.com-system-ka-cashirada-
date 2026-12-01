import Link from "next/link";
import type { ActivityType, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { PageHead } from "@/components/admin-shell";
import { timeAgo } from "@/lib/format";
import { countryName, describeActivity, TYPE_LABEL } from "@/lib/describe";

export const metadata = { title: "Access log" };
const PAGE = 40;
const STUDENT_TYPES: ActivityType[] = ["UNLOCK_SUCCESS", "UNLOCK_FAILED", "UNLOCK_BLOCKED", "QR_SCANNED", "FILE_OPENED", "SUSPICIOUS"];

export default async function Activity({ searchParams }: { searchParams: Promise<{ type?: string; course?: string; page?: string; scope?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const type = sp.type && sp.type in TYPE_LABEL ? (sp.type as ActivityType) : undefined;
  const where: Prisma.ActivityLogWhereInput = {
    ...(type ? { type } : sp.scope === "admin" ? { type: { notIn: STUDENT_TYPES } } : { type: { in: STUDENT_TYPES } }),
    ...(sp.course ? { courseId: sp.course } : {}),
  };
  const dayAgo = new Date(Date.now() - 864e5);
  const [rows, total, courses, readers, opens24, alerts] = await Promise.all([
    db.activityLog.findMany({ where, orderBy: { createdAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE, include: { grant: { select: { holderName: true } }, course: { select: { title: true } }, admin: { select: { name: true } } } }),
    db.activityLog.count({ where }),
    db.course.findMany({ select: { id: true, title: true }, orderBy: { title: "asc" } }),
    db.activityLog.findMany({ where: { type: "FILE_OPENED", grantId: { not: null } }, distinct: ["grantId"], select: { grantId: true } }),
    db.activityLog.count({ where: { type: "FILE_OPENED", createdAt: { gte: dayAgo } } }),
    db.activityLog.count({ where: { type: { in: ["SUSPICIOUS", "UNLOCK_BLOCKED"] }, createdAt: { gte: dayAgo } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const qs = (o: Record<string, string | undefined>) => { const p = new URLSearchParams(); const m = { ...sp, ...o }; Object.entries(m).forEach(([k, v]) => v && p.set(k, v)); return `/admin/activity?${p}`; };
  const toneCls = { info: "badge-blue", ok: "badge-ok", warn: "badge-warn", bad: "badge-bad" };

  return (
    <>
      <PageHead title="Access log" sub="Who opened what, when, and from where." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <div className="card p-5"><div className="text-sm text-ink-2">People who have read lessons</div><b className="text-3xl font-extrabold text-navy">{readers.length}</b></div>
        <div className="card p-5"><div className="text-sm text-ink-2">Files opened in 24 h</div><b className="text-3xl font-extrabold text-navy">{opens24}</b></div>
        <div className="card p-5"><div className="text-sm text-ink-2">Security alerts in 24 h</div><b className={`text-3xl font-extrabold ${alerts ? "text-[#d9362b]" : "text-navy"}`}>{alerts}</b></div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={qs({ scope: undefined, type: undefined, page: undefined })} className={`chip ${!type && sp.scope !== "admin" ? "on" : ""}`}>Students</Link>
        <Link href={qs({ scope: "admin", type: undefined, page: undefined })} className={`chip ${sp.scope === "admin" && !type ? "on" : ""}`}>Admin</Link>
        <span className="mx-1 h-5 w-px bg-line" />
        {(["UNLOCK_SUCCESS", "FILE_OPENED", "UNLOCK_FAILED", "SUSPICIOUS"] as const).map((t) => <Link key={t} href={qs({ type: t, scope: undefined, page: undefined })} className={`chip ${type === t ? "on" : ""}`}>{TYPE_LABEL[t]}</Link>)}
        <form className="ml-auto"><select name="course" defaultValue={sp.course ?? ""} className="input h-9 w-auto text-[13px]" aria-label="Filter by course">
          <option value="">All courses</option>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>{type && <input type="hidden" name="type" value={type} />}<button className="btn btn-ghost btn-sm ml-2">Filter</button></form>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead><tr><th className="th">When</th><th className="th">Event</th><th className="th">Location</th><th className="th">Device</th><th className="th">IP</th></tr></thead>
          <tbody>
            {rows.map((l) => {
              const d = describeActivity({ type: l.type, holder: l.grant?.holderName, admin: l.admin?.name, course: l.course?.title, meta: l.meta });
              return (
                <tr key={l.id} className={l.type === "SUSPICIOUS" || l.type === "UNLOCK_BLOCKED" ? "bg-[#fff8e8]" : "hover:bg-sky-50/60"}>
                  <td className="td whitespace-nowrap text-ink-2" title={l.createdAt.toISOString()}>{timeAgo(l.createdAt)}</td>
                  <td className="td"><span className={`badge mb-1 ${toneCls[d.tone]}`}>{TYPE_LABEL[l.type] ?? l.type}</span><div className="text-[13.5px]">{d.text}</div></td>
                  <td className="td text-ink-2">{[l.city, countryName(l.country)].filter(Boolean).join(", ") || "Unknown"}</td>
                  <td className="td text-ink-2">{l.device ?? "—"}</td>
                  <td className="td font-mono text-[12.5px] text-ink-3">{l.ip ?? "—"}</td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={5} className="td py-14 text-center text-ink-3">No activity yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-ink-2">
          <span>Page {page} of {pages} · {total.toLocaleString()} events</span>
          <div className="flex gap-2">{page > 1 && <Link className="btn btn-ghost btn-sm" href={qs({ page: String(page - 1) })}>Previous</Link>}{page < pages && <Link className="btn btn-ghost btn-sm" href={qs({ page: String(page + 1) })}>Next</Link>}</div>
        </div>
      )}
    </>
  );
}
