import Link from "next/link";
import { BookOpen, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { PageHead } from "@/components/admin-shell";
import DeleteCourse from "@/components/delete-course";
import { fmtBytes, fmtDate } from "@/lib/format";

export const metadata = { title: "Courses" };

export default async function Courses() {
  const courses = await db.course.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { files: true, grants: true } }, files: { select: { sizeBytes: true } } },
  });
  return (
    <>
      <PageHead title="Courses" sub={`${courses.length} course${courses.length === 1 ? "" : "s"}`}>
        <Link href="/admin/courses/new" className="btn btn-primary"><Plus size={17} /> Upload ZIP</Link>
      </PageHead>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px]">
          <thead><tr><th className="th">Course</th><th className="th">Category</th><th className="th">Files</th><th className="th">Size</th><th className="th">People</th><th className="th">Status</th><th className="th">Created</th><th className="th text-right">Delete</th></tr></thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.id} className="hover:bg-sky-50/60">
                <td className="td"><Link href={`/admin/courses/${c.id}`} className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-sky-400 text-white"><BookOpen size={17} /></span><b className="hover:text-brand">{c.title}</b></Link></td>
                <td className="td text-ink-2">{c.category}</td>
                <td className="td">{c._count.files}</td>
                <td className="td text-ink-2">{fmtBytes(c.files.reduce((a, f) => a + Number(f.sizeBytes), 0))}</td>
                <td className="td">{c._count.grants}</td>
                <td className="td"><span className={`badge ${c.status === "PUBLISHED" ? "badge-ok" : "badge-gray"}`}>{c.status === "PUBLISHED" ? "Published" : "Draft"}</span></td>
                <td className="td text-ink-2">{fmtDate(c.createdAt)}</td>
                <td className="td"><div className="flex justify-end"><DeleteCourse id={c.id} title={c.title} /></div></td>
              </tr>
            ))}
            {!courses.length && <tr><td colSpan={8} className="td py-14 text-center text-ink-3">No courses yet. <Link href="/admin/courses/new" className="font-semibold text-brand">Upload your first ZIP</Link></td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
