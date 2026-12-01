import Link from "next/link";
import { BookOpen, FileArchive, QrCode, Users, AlertTriangle, ArrowRight } from "lucide-react";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { describeActivity } from "@/lib/describe";
import { PageHead } from "@/components/admin-shell";
import { fmtBytes, fmtDate, timeAgo } from "@/lib/format";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const since = new Date(Date.now() - 14 * 864e5);
  const [courses, zips, students, sessions, recent, logs, daily, sizes, byKind, alerts, s] = await Promise.all([
    db.course.count(),
    db.zipUpload.count({ where: { status: "READY" } }),
    db.accessGrant.count(),
    db.activityLog.count({ where: { type: "UNLOCK_SUCCESS" } }),
    db.course.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { _count: { select: { files: true, grants: true } } } }),
    db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { grant: { select: { holderName: true } }, course: { select: { title: true } }, admin: { select: { name: true } } } }),
    db.$queryRaw<{ d: Date; unlocks: bigint; opens: bigint }[]>`
      SELECT date_trunc('day', "createdAt") AS d,
             COUNT(*) FILTER (WHERE type = 'UNLOCK_SUCCESS') AS unlocks,
             COUNT(*) FILTER (WHERE type = 'FILE_OPENED') AS opens
      FROM "ActivityLog" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 1`,
    Promise.all([db.zipUpload.aggregate({ _sum: { sizeBytes: true } }), db.courseFile.aggregate({ _sum: { sizeBytes: true } })]),
    db.courseFile.groupBy({ by: ["kind"], _sum: { sizeBytes: true } }),
    db.activityLog.count({ where: { type: { in: ["SUSPICIOUS", "UNLOCK_BLOCKED"] }, createdAt: { gte: new Date(Date.now() - 864e5) } } }),
    getSettings(),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() - (13 - i));
    const row = daily.find((r) => new Date(r.d).getTime() === d.getTime());
    return { d, unlocks: Number(row?.unlocks ?? 0), opens: Number(row?.opens ?? 0) };
  });
  const max = Math.max(1, ...days.map((x) => x.opens));
  const used = Number(sizes[0]._sum.sizeBytes ?? 0) + Number(sizes[1]._sum.sizeBytes ?? 0);
  const limit = s.storageLimitGb * 1073741824;
  const stats = [
    { l: "Courses", v: courses, i: BookOpen, c: "bg-sky-100 text-brand" },
    { l: "ZIP files", v: zips, i: FileArchive, c: "bg-[#e4f7ef] text-[#0e9f6e]" },
    { l: "People with access", v: students, i: Users, c: "bg-[#ece9fe] text-[#6d4fe0]" },
    { l: "QR unlocks", v: sessions, i: QrCode, c: "bg-[#fff4dc] text-[#b7791f]" },
  ];
  const tone = { info: "bg-sky-100 text-brand", ok: "bg-[#e4f7ef] text-[#0e9f6e]", warn: "bg-[#fff4dc] text-[#b7791f]", bad: "bg-[#fde8e6] text-[#d9362b]" };

  return (
    <>
      <PageHead title="Dashboard" sub="Overview of courses, access and activity.">
        <Link href="/admin/courses/new" className="btn btn-primary">Upload ZIP</Link>
        <Link href="/admin/users" className="btn btn-ghost">Share access</Link>
      </PageHead>

      {alerts > 0 && (
        <Link href="/admin/activity?type=SUSPICIOUS" className="mb-5 flex items-center gap-3 rounded-2xl border border-[#f5d5a0] bg-[#fff8e8] px-5 py-3.5 text-sm text-[#7a5314]">
          <AlertTriangle size={18} /> <b>{alerts} security alert{alerts === 1 ? "" : "s"}</b> in the last 24 hours — review the access log. <ArrowRight size={16} className="ml-auto" />
        </Link>
      )}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((x) => (
          <div key={x.l} className="card p-5">
            <span className={`mb-3 grid h-10 w-10 place-items-center rounded-xl ${x.c}`}><x.i size={19} /></span>
            <div className="text-3xl font-extrabold tracking-tight text-navy">{x.v.toLocaleString()}</div>
            <div className="text-[13.5px] text-ink-2">{x.l}</div>
          </div>
        ))}
      </div>

      <div className="mb-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="card p-6">
          <div className="mb-1 flex items-center justify-between"><h2 className="font-bold">Reading activity</h2><span className="text-xs text-ink-3">Last 14 days</span></div>
          <div className="mb-3 flex gap-4 text-xs text-ink-2"><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-brand" />Files opened</span><span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-sky-300" />QR unlocks</span></div>
          <div className="flex h-44 items-end gap-1.5" role="img" aria-label="Bar chart of file opens and unlocks per day">
            {days.map((x, i) => (
              <div key={i} className="group relative flex h-full flex-1 flex-col justify-end gap-0.5" title={`${x.d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}: ${x.opens} opens, ${x.unlocks} unlocks`}>
                <i className="block rounded-t bg-brand/90 transition group-hover:bg-brand" style={{ height: `${(x.opens / max) * 100}%`, minHeight: x.opens ? 3 : 0 }} />
                <i className="block rounded-b bg-sky-300" style={{ height: `${(x.unlocks / max) * 100}%`, minHeight: x.unlocks ? 3 : 0 }} />
                <span className="mt-1 text-center text-[10px] text-ink-3">{x.d.getUTCDate()}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card p-6">
          <h2 className="mb-4 font-bold">Storage</h2>
          <div className="text-3xl font-extrabold text-navy">{fmtBytes(used)}</div>
          <div className="mb-3 text-sm text-ink-2">of {fmtBytes(limit)} used</div>
          <div className="mb-5 h-2 overflow-hidden rounded-full bg-sky-100"><i className="block h-full rounded-full bg-brand" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} /></div>
          <div className="space-y-2.5 text-sm">
            {byKind.map((k) => <div key={k.kind} className="flex justify-between"><span className="capitalize text-ink-2">{k.kind.toLowerCase()}</span><b>{fmtBytes(Number(k._sum.sizeBytes ?? 0))}</b></div>)}
            {!byKind.length && <p className="text-ink-3">No files yet.</p>}
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card p-6">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Recently uploaded courses</h2><Link href="/admin/courses" className="text-[13px] font-semibold text-brand">View all</Link></div>
          {recent.length === 0 && <p className="py-6 text-center text-ink-3">No courses yet. <Link className="font-semibold text-brand" href="/admin/courses/new">Upload your first ZIP</Link></p>}
          {recent.map((c) => (
            <Link key={c.id} href={`/admin/courses/${c.id}`} className="-mx-2 flex items-center gap-3.5 rounded-xl p-2.5 hover:bg-sky-50">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand to-sky-400 text-white"><BookOpen size={18} /></span>
              <div className="min-w-0 flex-1"><b className="block truncate text-sm">{c.title}</b><span className="text-xs text-ink-3">{c._count.files} files · {c._count.grants} people · {fmtDate(c.createdAt)}</span></div>
              <span className={`badge ${c.status === "PUBLISHED" ? "badge-ok" : "badge-gray"}`}>{c.status === "PUBLISHED" ? "Published" : "Draft"}</span>
            </Link>
          ))}
        </div>
        <div className="card p-6">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-bold">Latest activity</h2><Link href="/admin/activity" className="text-[13px] font-semibold text-brand">Access log</Link></div>
          {logs.length === 0 && <p className="py-6 text-center text-ink-3">Nothing yet.</p>}
          {logs.map((l) => {
            const d = describeActivity({ type: l.type, holder: l.grant?.holderName, admin: l.admin?.name, course: l.course?.title, meta: l.meta });
            return (
              <div key={l.id} className="flex items-start gap-3 py-2.5 text-[13.5px]">
                <span className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${tone[d.tone].split(" ")[0]} ring-4 ring-white`} />
                <span className="flex-1">{d.text}</span><time className="whitespace-nowrap text-xs text-ink-3">{timeAgo(l.createdAt)}</time>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
