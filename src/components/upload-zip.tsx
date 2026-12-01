"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileArchive, Loader2, UploadCloud, XCircle } from "lucide-react";
import { api, fmtBytes } from "./ui";

export type UploadState = { phase: "idle" | "uploading" | "processing" | "done" | "error"; pct: number; message: string };

/** Streams a ZIP to the server (raw body, with progress) then polls extraction status. */
export function uploadZip(file: File, courseId: string, replace: boolean, csrf: string, on: (s: UploadState) => void): Promise<{ files: number; skipped: number }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/admin/courses/${courseId}/upload?name=${encodeURIComponent(file.name)}&replace=${replace ? 1 : 0}`);
    xhr.setRequestHeader("Content-Type", "application/zip");
    xhr.setRequestHeader("x-csrf-token", csrf);
    xhr.upload.onprogress = (e) => e.lengthComputable && on({ phase: "uploading", pct: (e.loaded / e.total) * 100, message: `Uploading… ${fmtBytes(e.loaded)} of ${fmtBytes(e.total)}` });
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.onload = async () => {
      let data: { uploadId?: string; error?: string } = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* ignore */ }
      if (xhr.status !== 200 || !data.uploadId) return reject(new Error(data.error ?? "Upload failed"));
      on({ phase: "processing", pct: 100, message: "Checking and extracting files…" });
      for (let i = 0; i < 1800; i++) {
        await new Promise((r) => setTimeout(r, 1200));
        try {
          const s = await api<{ status: string; error?: string; fileCount: number; skipped: number }>(`/api/admin/uploads/${data.uploadId}`, "GET");
          if (s.status === "READY") { on({ phase: "done", pct: 100, message: `${s.fileCount} files ready` }); return resolve({ files: s.fileCount, skipped: s.skipped }); }
          if (s.status === "FAILED") return reject(new Error(s.error ?? "The ZIP was rejected"));
        } catch { /* keep polling */ }
      }
      reject(new Error("Processing is taking too long. Check the course page later."));
    };
    on({ phase: "uploading", pct: 0, message: "Starting upload…" });
    xhr.send(file);
  });
}

export function Dropzone({ file, onFile, state, disabled }: { file: File | null; onFile: (f: File | null) => void; state: UploadState; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [err, setErr] = useState("");

  function pick(f?: File | null) {
    setErr("");
    if (!f) return;
    if (!/\.(zip|rar)$/i.test(f.name)) return setErr("Only .zip and .rar files are accepted.");
    if (f.size === 0) return setErr("This file is empty.");
    onFile(f);
  }

  if (file) {
    const busy = state.phase === "uploading" || state.phase === "processing";
    return (
      <div className="rounded-2xl border border-line bg-white p-4">
        <div className="flex items-center gap-3.5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-sky-100 text-brand"><FileArchive size={22} /></span>
          <div className="min-w-0 flex-1"><b className="block truncate text-sm">{file.name}</b><span className="text-xs text-ink-3">{fmtBytes(file.size)}</span></div>
          {state.phase === "idle" && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onFile(null)}>Remove</button>}
          {busy && <Loader2 className="animate-spin text-brand" size={20} />}
          {state.phase === "done" && <CheckCircle2 className="text-[#0e9f6e]" size={22} />}
          {state.phase === "error" && <XCircle className="text-[#d9362b]" size={22} />}
        </div>
        {state.phase !== "idle" && (
          <div className="mt-3">
            <div className="h-2.5 overflow-hidden rounded-full bg-sky-100"><i className={`block h-full rounded-full transition-all ${state.phase === "error" ? "bg-[#d9362b]" : "bg-gradient-to-r from-brand to-sky-400"}`} style={{ width: `${state.phase === "processing" ? 100 : state.pct}%` }} /></div>
            <p className={`mt-1.5 text-[13px] ${state.phase === "error" ? "font-medium text-[#d9362b]" : "text-ink-2"}`}>{state.message}</p>
          </div>
        )}
      </div>
    );
  }
  return (
    <div>
      <div role="button" tabIndex={0} aria-label="Choose a ZIP file" onClick={() => !disabled && input.current?.click()} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files[0]); }}
        className={`cursor-pointer rounded-2xl border-2 border-dashed px-6 py-10 text-center transition ${over ? "scale-[1.01] border-brand bg-sky-100" : "border-[#b9cdf2] bg-sky-50 hover:border-brand hover:bg-sky-100"}`}>
        <span className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-2xl bg-white text-brand shadow-card"><UploadCloud size={28} /></span>
        <b className="block text-[17px]">Drag and drop your ZIP or RAR here</b>
        <span className="text-sm text-ink-2">or click to browse · PDF, PPTX, DOCX, images, text, audio (MP3, WAV, M4A…) and video (MP4, WebM)</span>
        <input ref={input} type="file" accept=".zip,.rar,application/zip,application/vnd.rar,application/x-rar-compressed" hidden onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {err && <p role="alert" className="mt-2 text-[13px] font-medium text-[#d9362b]">{err}</p>}
    </div>
  );
}
