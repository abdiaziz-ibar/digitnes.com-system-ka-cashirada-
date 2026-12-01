"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, FileArchive, FileText, Film, Image as ImageIcon, Music, Presentation, ScrollText, Trash2 } from "lucide-react";
import { api, fmtBytes, fmtDate, getCsrf, Switch, useToast } from "../../../../../components/ui";
import { Dropzone, uploadZip, type UploadState } from "../../../../../components/upload-zip";
import { GrantsTable, type GrantRow } from "../../../../../components/grants";

type Course = { id: string; title: string; description: string; category: string; subject: string; status: "DRAFT" | "PUBLISHED" };
type FileRow = { id: string; uploadId: string; path: string; kind: string; size: number; hasPreview: boolean };
type Up = { id: string; name: string; status: string; error: string | null; size: number; files: number; skipped: number; scan: string | null; at: string };
const ICON: Record<string, typeof FileText> = { PDF: FileText, IMAGE: ImageIcon, TEXT: ScrollText, DOCX: FileText, PPTX: Presentation, AUDIO: Music, VIDEO: Film };

export default function CourseDetail({ course, files, uploads, grants }: { course: Course; files: FileRow[]; uploads: Up[]; grants: GrantRow[] }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<"files" | "access" | "details">("files");
  const [f, setF] = useState(course);
  const [zip, setZip] = useState<File | null>(null);
  const [replace, setReplace] = useState(false);
  const [st, setSt] = useState<UploadState>({ phase: "idle", pct: 0, message: "" });
  const [saving, setSaving] = useState(false);

  const publish = async (v: boolean) => {
    try { await api(`/api/admin/courses/${course.id}`, "PATCH", { status: v ? "PUBLISHED" : "DRAFT" }); toast(v ? "Course published" : "Course unpublished"); router.refresh(); } catch (e) { toast((e as Error).message); }
  };
  async function startUpload() {
    if (!zip) return;
    try { await uploadZip(zip, course.id, replace, getCsrf(), setSt); toast("ZIP processed"); setZip(null); setSt({ phase: "idle", pct: 0, message: "" }); router.refresh(); }
    catch (e) { setSt((s) => ({ ...s, phase: "error", message: (e as Error).message })); }
  }
  async function saveDetails(e: React.FormEvent) {
    e.preventDefault(); setSaving(true);
    try { await api(`/api/admin/courses/${course.id}`, "PATCH", { title: f.title, description: f.description, category: f.category, subject: f.subject }); toast("Details saved"); router.refresh(); } catch (e) { toast((e as Error).message); }
    setSaving(false);
  }
  async function delFile(id: string, path: string) {
    if (!confirm(`Delete “${path}”? This can't be undone.`)) return;
    try { await api(`/api/admin/files/${id}`, "DELETE"); toast("File deleted"); router.refresh(); } catch (e) { toast((e as Error).message); }
  }
  async function delUpload(u: Up) {
    if (!confirm(`Remove “${u.name}” and all ${files.filter((x) => x.uploadId === u.id).length} files that came from it? This can't be undone.`)) return;
    try { await api(`/api/admin/uploads/${u.id}`, "DELETE"); toast("Archive removed"); router.refresh(); } catch (e) { toast((e as Error).message); }
  }
  async function delCourse() {
    if (!confirm(`Delete “${course.title}”, all its files and every access link? This can't be undone.`)) return;
    try { await api(`/api/admin/courses/${course.id}`, "DELETE"); toast("Course deleted"); router.push("/admin/courses"); router.refresh(); } catch (e) { toast((e as Error).message); }
  }

  return (
    <>
      <div className="card mb-5 flex flex-wrap items-center gap-4 p-4 sm:px-6">
        <span className={`badge ${course.status === "PUBLISHED" ? "badge-ok" : "badge-gray"}`}>{course.status === "PUBLISHED" ? "Published" : "Draft"}</span>
        <span className="text-sm text-ink-2">{files.length} files · {grants.length} people</span>
        <div className="ml-auto flex items-center gap-3"><span className="text-sm font-semibold">Published</span><Switch on={course.status === "PUBLISHED"} onChange={publish} label="Published" /></div>
      </div>

      {course.status === "DRAFT" && files.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#f5d5a0] bg-[#fff8e8] px-5 py-3.5 text-sm text-[#7a5314]">
          <b>This course is a draft.</b> Nobody can open it yet, even with a QR code and password.
          <button className="btn btn-primary btn-sm ml-auto" onClick={() => publish(true)}>Publish now</button>
        </div>
      )}

      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {([["files", "Files and ZIPs"], ["access", `People with access (${grants.length})`], ["details", "Details"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${tab === k ? "border-brand text-brand" : "border-transparent text-ink-2"}`}>{l}</button>
        ))}
      </div>

      {tab === "files" && (
        <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
          <div className="card overflow-hidden">
            <div className="border-b border-line px-5 py-4 font-bold">Lesson files <span className="font-normal text-ink-3">· grouped by uploaded archive</span></div>
            <div className="max-h-[640px] overflow-auto">
              {uploads.filter((u) => files.some((x) => x.uploadId === u.id)).map((u) => {
                const group = files.filter((x) => x.uploadId === u.id);
                return (
                  <section key={u.id}>
                    <div className="sticky top-0 z-[1] flex items-center gap-3 border-b border-line bg-sky-50 px-5 py-3">
                      <FileArchive size={18} className="shrink-0 text-brand" />
                      <div className="min-w-0 flex-1"><b dir="auto" className="block truncate text-sm" title={u.name}>{u.name}</b><span className="text-xs text-ink-3">{group.length} files · {fmtBytes(group.reduce((a, x) => a + x.size, 0))} · {fmtDate(u.at)}</span></div>
                      <button onClick={() => delUpload(u)} className="btn btn-ghost btn-sm text-[#d9362b]"><Trash2 size={14} /> Remove</button>
                    </div>
                    {group.map((x) => { const I = ICON[x.kind] ?? FileText; const i = x.path.lastIndexOf("/"); const base = x.path.slice(i + 1); const dir = i > 0 ? x.path.slice(0, i) : ""; return (
                      <div key={x.id} className="flex items-center gap-3 border-b border-line px-5 py-2.5 text-sm hover:bg-sky-50/60">
                        <I size={16} className="shrink-0 text-brand" />
                        <span className="min-w-0 flex-1" title={x.path}><span dir="auto" className="block truncate">{base}</span>{dir && <span dir="auto" className="block truncate text-xs text-ink-3">{dir}</span>}</span>
                        <span className="text-xs text-ink-3">{fmtBytes(x.size)}</span>
                        {x.hasPreview && <a href={`/api/admin/files/${x.id}`} target="_blank" rel="noopener noreferrer" aria-label="Preview" className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-sky-100 hover:text-brand"><Eye size={16} /></a>}
                        <button aria-label="Delete file" onClick={() => delFile(x.id, x.path)} className="grid h-8 w-8 place-items-center rounded-lg text-ink-2 hover:bg-[#fde8e6] hover:text-[#d9362b]"><Trash2 size={16} /></button>
                      </div>
                    ); })}
                  </section>
                );
              })}
              {!files.length && <p className="py-12 text-center text-ink-3">No files yet. Upload a ZIP or RAR.</p>}
            </div>
          </div>
          <div className="space-y-5">
            <div className="card p-5">
              <h3 className="mb-3 font-bold">Add or replace ZIP</h3>
              <Dropzone file={zip} onFile={(x) => { setZip(x); setSt({ phase: "idle", pct: 0, message: "" }); }} state={st} />
              {zip && st.phase === "idle" && (
                <>
                  <label className="mt-4 flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-1" checked={replace} onChange={(e) => setReplace(e.target.checked)} /><span><b>Replace existing materials</b><br /><span className="text-ink-3">Removes the current files after the new ZIP is processed.</span></span></label>
                  <button className="btn btn-primary mt-4 w-full" onClick={startUpload}>Upload ZIP</button>
                </>
              )}
            </div>
            <div className="card p-5">
              <h3 className="mb-3 font-bold">Upload history</h3>
              {uploads.map((u) => (
                <div key={u.id} className="flex items-start gap-3 border-t border-line py-3 first:border-0 first:pt-0 text-sm">
                  <FileArchive size={18} className="mt-0.5 shrink-0 text-ink-3" />
                  <div className="min-w-0 flex-1"><b className="block truncate">{u.name}</b><span className="text-xs text-ink-3">{fmtDate(u.at)} · {fmtBytes(u.size)}{u.status === "READY" ? ` · ${u.files} files${u.skipped ? `, ${u.skipped} skipped` : ""}` : ""}{u.scan ? ` · ${u.scan}` : ""}</span>{u.error && <span className="mt-0.5 block text-xs font-medium text-[#d9362b]">{u.error}</span>}</div>
                  <span className={`badge ${u.status === "READY" ? "badge-ok" : u.status === "FAILED" ? "badge-bad" : "badge-warn"}`}>{u.status.toLowerCase()}</span>
                  {u.status !== "READY" && u.status !== "PROCESSING" && <button aria-label="Remove" onClick={() => delUpload(u)} className="grid h-7 w-7 place-items-center rounded-lg text-ink-2 hover:bg-[#fde8e6] hover:text-[#d9362b]"><Trash2 size={14} /></button>}
                </div>
              ))}
              {!uploads.length && <p className="text-sm text-ink-3">No uploads yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "access" && <GrantsTable rows={grants} courses={[{ id: course.id, title: course.title }]} showCourse={false} courseId={course.id} />}

      {tab === "details" && (
        <form onSubmit={saveDetails} className="card max-w-2xl p-6">
          <div className="mb-4"><label className="label">Title</label><input className="input" required value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="mb-4"><label className="label">Description</label><textarea className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="mb-5 grid gap-4 sm:grid-cols-2"><div><label className="label">Category</label><input className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></div><div><label className="label">Subject</label><input className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></div></div>
          <div className="flex flex-wrap gap-3"><button className="btn btn-primary" disabled={saving}>Save details</button><button type="button" className="btn btn-ghost ml-auto text-[#d9362b]" onClick={delCourse}><Trash2 size={16} /> Delete course</button></div>
        </form>
      )}
    </>
  );
}
