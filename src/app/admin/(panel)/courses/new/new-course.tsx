"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { api, getCsrf, Switch, useToast } from "../../../../../components/ui";
import { Dropzone, uploadZip, type UploadState } from "../../../../../components/upload-zip";

export default function NewCourse({ categories }: { categories: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [f, setF] = useState({ title: "", description: "", category: categories[0] ?? "General", subject: "" });
  const [file, setFile] = useState<File | null>(null);
  const [publish, setPublish] = useState(false);
  const [state, setState] = useState<UploadState>({ phase: "idle", pct: 0, message: "" });
  const [err, setErr] = useState("");
  const busy = state.phase === "uploading" || state.phase === "processing";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!file) return setErr("Choose a ZIP file first.");
    try {
      const { id } = await api<{ id: string }>("/api/admin/courses", "POST", f);
      await uploadZip(file, id, false, getCsrf(), setState);
      if (publish) await api(`/api/admin/courses/${id}`, "PATCH", { status: "PUBLISHED" });
      toast(publish ? "Course published" : "Course saved as draft");
      router.push(`/admin/courses/${id}`);
    } catch (e) {
      setState((s) => ({ ...s, phase: "error", message: (e as Error).message }));
      setErr((e as Error).message);
    }
  }

  return (
    <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
      <div className="card p-6">
        <h2 className="mb-4 font-bold">1 · ZIP file</h2>
        <Dropzone file={file} onFile={(x) => { setFile(x); setState({ phase: "idle", pct: 0, message: "" }); if (x && !f.title) setF((p) => ({ ...p, title: x.name.replace(/\.zip$/i, "").replace(/[-_]+/g, " ") })); }} state={state} disabled={busy} />
        <ul className="mt-5 space-y-2 text-[13.5px] text-ink-2">
          {["Checked for a valid ZIP structure", "Zip-bomb and file-size limits enforced", "Unsafe paths blocked, folders preserved", "Supported lesson files identified automatically"].map((t) => (
            <li key={t} className="flex items-center gap-2.5"><ShieldCheck size={15} className="text-[#0e9f6e]" />{t}</li>
          ))}
        </ul>
      </div>
      <div className="card p-6">
        <h2 className="mb-4 font-bold">2 · Course details</h2>
        <div className="mb-4"><label className="label" htmlFor="t">Course title</label><input id="t" className="input" required minLength={2} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} disabled={busy} /></div>
        <div className="mb-4"><label className="label" htmlFor="d">Description</label><textarea id="d" className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} disabled={busy} /></div>
        <div className="mb-4 grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="c">Category</label><input id="c" className="input" list="cats" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} disabled={busy} /><datalist id="cats">{categories.map((c) => <option key={c} value={c} />)}</datalist></div>
          <div><label className="label" htmlFor="s">Subject</label><input id="s" className="input" value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} disabled={busy} /></div>
        </div>
        <div className="flex items-center justify-between border-t border-line py-4">
          <div><b className="block text-sm">Publish after upload</b><small className="text-ink-3">Drafts can&apos;t be opened by students.</small></div>
          <Switch on={publish} onChange={setPublish} label="Publish after upload" />
        </div>
        {err && <p role="alert" className="mb-3 rounded-xl bg-[#fde8e6] px-3.5 py-2.5 text-[13.5px] font-medium text-[#d9362b]">{err}</p>}
        <button className="btn btn-primary btn-lg w-full" disabled={busy || state.phase === "done"}>{busy ? "Working…" : "Create course and upload"}</button>
      </div>
    </form>
  );
}
