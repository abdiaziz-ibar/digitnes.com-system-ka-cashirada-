"use client";

import Link from "next/link";
import ThemeToggle from "@/components/theme-toggle";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, ChevronDown, Check, File as FileIcon, FileText, Folder, FolderOpen, Film, Image as ImageIcon, Music, Maximize2, Minimize2, PanelLeft, Presentation, ShieldCheck, ZoomIn, ZoomOut, Loader2 } from "lucide-react";

type F = { id: string; path: string; name: string; kind: "PDF" | "IMAGE" | "TEXT" | "DOCX" | "PPTX" | "AUDIO" | "VIDEO"; size: number; noPreview: boolean };
type P = { fileId: string; position: number; page: number; completed: boolean; at: string };
type Node = { name: string; path: string; file?: F; children: Node[] };

function buildTree(files: F[]): Node[] {
  const root: Node = { name: "", path: "", children: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let cur = root;
    parts.forEach((part, i) => {
      const p = parts.slice(0, i + 1).join("/");
      let n = cur.children.find((c) => c.path === p);
      if (!n) { n = { name: part, path: p, children: [], file: i === parts.length - 1 ? f : undefined }; cur.children.push(n); }
      cur = n;
    });
  }
  const order = (ns: Node[]) => { ns.sort((a, b) => (a.file ? 1 : 0) - (b.file ? 1 : 0)); ns.forEach((n) => order(n.children)); };
  order(root.children);
  return root.children;
}

const flatten = (ns: Node[]): F[] => ns.flatMap((n) => (n.file ? [n.file] : flatten(n.children)));

const KIND_ICON = { PDF: FileText, IMAGE: ImageIcon, TEXT: FileIcon, DOCX: FileText, PPTX: Presentation, AUDIO: Music, VIDEO: Film } as const;
const KIND_COLOR = { PDF: "text-[#e5484d]", IMAGE: "text-[#8b5cf6]", TEXT: "text-[#64748b]", DOCX: "text-[#2563eb]", PPTX: "text-[#f08a24]", AUDIO: "text-[#0e9f6e]", VIDEO: "text-[#0ea5e9]" } as const;

export default function Reader(props0: { token: string; courseTitle: string; holder: string; sessionTag: string; settings: { watermark: boolean; blockRightClick: boolean }; files: F[]; progress: P[] }) {
  const tree = useMemo(() => buildTree(props0.files), [props0.files]);
  const files = useMemo(() => flatten(tree), [tree]);
  const props = props0;
  const { token } = props;
  const progMap = useRef(new Map(props.progress.map((p) => [p.fileId, p])));
  const [done, setDone] = useState(() => new Set(props.progress.filter((p) => p.completed).map((p) => p.fileId)));
  const last = props.progress[0];
  const [current, setCurrent] = useState<string>(() => (last && files.some((f) => f.id === last.fileId) ? last.fileId : files[0]?.id));
  const [zoom, setZoom] = useState(1);
  const [treeOpen, setTreeOpen] = useState(false);
  const [focus, setFocus] = useState(false);
  const [open, setOpen] = useState<Set<string>>(() => {
    const s = new Set<string>();
    const cf = files.find((f) => f.id === current);
    if (cf) cf.path.split("/").slice(0, -1).forEach((_, i, a) => s.add(a.slice(0, i + 1).join("/")));
    return s;
  });
  const [page, setPage] = useState({ cur: 1, total: 0 });
  const [resumed, setResumed] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const idx = files.findIndex((f) => f.id === current);
  const file = files[idx];
  const go = useCallback((d: number) => { const n = files[idx + d]; if (n) { setCurrent(n.id); setPage({ cur: 1, total: 0 }); } }, [files, idx]);

  const report = useCallback((reason: string) => {
    fetch(`/api/learn/${token}/progress`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, fileId: current }) }).catch(() => undefined);
  }, [token, current]);

  /* ----- progress saving (debounced) ----- */
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const save = useCallback((fileId: string, position: number, pg: number) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const completed = position > 0.9;
      progMap.current.set(fileId, { fileId, position, page: pg, completed, at: new Date().toISOString() });
      if (completed) setDone((d) => (d.has(fileId) ? d : new Set(d).add(fileId)));
      fetch(`/api/learn/${token}/progress`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId, position, page: pg, ...(completed ? { completed: true } : {}) }) }).catch(() => undefined);
    }, 700);
  }, [token]);

  const onScroll = useCallback(() => {
    const el = stageRef.current;
    if (!el || !current) return;
    const max = el.scrollHeight - el.clientHeight;
    const pos = max > 0 ? el.scrollTop / max : 1;
    const pg = page.total ? Math.min(page.total, Math.max(1, Math.round(pos * (page.total - 1)) + 1)) : 1;
    setPage((p) => (p.cur === pg ? p : { ...p, cur: pg }));
    save(current, Math.min(1, Math.max(0, pos)), pg);
  }, [current, page.total, save]);

  const restoreScroll = useCallback(() => {
    const el = stageRef.current;
    const p = progMap.current.get(current);
    if (!el || !p || p.position <= 0.01 || p.position > 0.97) return;
    requestAnimationFrame(() => {
      el.scrollTop = p.position * (el.scrollHeight - el.clientHeight);
      setResumed(true);
      setTimeout(() => setResumed(false), 3500);
    });
  }, [current]);

  /* ----- deterrents ----- */
  useEffect(() => {
    const block = (e: Event) => { if (props.settings.blockRightClick) { e.preventDefault(); if (e.type === "contextmenu") report("contextmenu"); } };
    const keys = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ["s", "p", "u"].includes(k)) { e.preventDefault(); report(k === "p" ? "print" : "save"); }
      if ((e.ctrlKey || e.metaKey) && ["c", "a"].includes(k)) { e.preventDefault(); if (k === "c") report("copy"); }
      if (e.key === "ArrowRight" && !e.altKey && e.target === document.body) go(1);
      if (e.key === "ArrowLeft" && !e.altKey && e.target === document.body) go(-1);
    };
    const bp = () => report("print");
    const root = rootRef.current;
    root?.addEventListener("contextmenu", block);
    root?.addEventListener("dragstart", block);
    root?.addEventListener("copy", block);
    root?.addEventListener("cut", block);
    window.addEventListener("keydown", keys);
    window.addEventListener("beforeprint", bp);
    return () => {
      root?.removeEventListener("contextmenu", block); root?.removeEventListener("dragstart", block);
      root?.removeEventListener("copy", block); root?.removeEventListener("cut", block);
      window.removeEventListener("keydown", keys); window.removeEventListener("beforeprint", bp);
    };
  }, [go, report, props.settings.blockRightClick]);

  useEffect(() => { const h = () => setFocus(!!document.fullscreenElement); document.addEventListener("fullscreenchange", h); return () => document.removeEventListener("fullscreenchange", h); }, []);
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen(); else rootRef.current?.requestFullscreen?.().catch(() => setFocus((f) => !f)); };

  const wmUrl = useMemo(() => {
    if (!props.settings.watermark) return "";
    const txt = `${props.holder} · ${props.sessionTag} · cloud.digitnes.com`.replace(/[<&>]/g, "");
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='260'><text x='20' y='150' transform='rotate(-24 210 130)' font-family='sans-serif' font-size='17' fill='#0b1f4b'>${txt}</text></svg>`;
    return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
  }, [props.holder, props.sessionTag, props.settings.watermark]);

  const renderNode = (n: Node, depth = 0): React.ReactNode => {
    if (n.file) {
      const f = n.file; const Icon = KIND_ICON[f.kind]; const on = f.id === current;
      return (
        <button key={n.path} onClick={() => { setCurrent(f.id); setPage({ cur: 1, total: 0 }); setTreeOpen(false); }} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] transition ${on ? "bg-sky-100 font-semibold text-brand" : "hover:bg-sky-50"}`}>
          <Icon size={16} className={KIND_COLOR[f.kind]} /><span className="flex-1 truncate">{f.name}</span>{done.has(f.id) && <Check size={14} className="text-[#0e9f6e]" />}
        </button>
      );
    }
    const isOpen = open.has(n.path);
    return (
      <div key={n.path}>
        <button onClick={() => setOpen((s) => { const x = new Set(s); if (x.has(n.path)) x.delete(n.path); else x.add(n.path); return x; })} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-semibold text-navy hover:bg-sky-50">
          {isOpen ? <ChevronDown size={14} className="text-ink-3" /> : <ChevronRight size={14} className="text-ink-3" />}
          {isOpen ? <FolderOpen size={16} className="text-[#f5b73b]" /> : <Folder size={16} className="text-[#f5b73b]" />}<span className="truncate">{n.name}</span>
        </button>
        {isOpen && <div className="ml-3.5 border-l border-dashed border-line pl-1.5">{n.children.map((c) => renderNode(c, depth + 1))}</div>}
      </div>
    );
  };

  if (!file) return <div className="grid min-h-screen place-items-center p-6 text-center text-ink-2">This course has no lessons yet.</div>;

  return (
    <div ref={rootRef} className="protected relative flex h-dvh flex-col bg-[#e9eef7]">
      <div className="z-10 flex h-[60px] shrink-0 items-center gap-1 border-b border-line bg-white px-3">
        <Link href="/learn" aria-label="Back to my courses" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100"><ArrowLeft size={19} /></Link>
        <button onClick={() => setTreeOpen(!treeOpen)} aria-label="Toggle lessons" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100 lg:hidden"><PanelLeft size={19} /></button>
        <div className="min-w-0 flex-1 px-2"><b className="block truncate text-sm">{file.name}</b><small className="block truncate text-xs text-ink-3">{props.courseTitle}</small></div>
        {page.total > 0 && <span className="hidden whitespace-nowrap px-2 text-[13px] text-ink-2 sm:block">{file.kind === "PPTX" ? "Slide" : "Page"} {page.cur} / {page.total}</span>}
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <button onClick={() => go(-1)} disabled={idx <= 0} aria-label="Previous lesson" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100 disabled:opacity-30"><ChevronLeft size={19} /></button>
        <button onClick={() => go(1)} disabled={idx >= files.length - 1} aria-label="Next lesson" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100 disabled:opacity-30"><ChevronRight size={19} /></button>
        <div className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <button onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(2)))} aria-label="Zoom out" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100"><ZoomOut size={18} /></button>
        <button onClick={() => setZoom(1)} className="hidden w-12 text-center text-[13px] font-semibold text-ink-2 sm:block" aria-label="Reset zoom">{Math.round(zoom * 100)}%</button>
        <button onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.1).toFixed(2)))} aria-label="Zoom in" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100"><ZoomIn size={18} /></button>
        <ThemeToggle />
        <button onClick={toggleFull} aria-label="Full screen" className="grid h-10 w-10 place-items-center rounded-lg text-ink-2 hover:bg-sky-100">{focus ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <aside className={`absolute inset-y-0 left-0 z-20 w-[300px] overflow-auto border-r border-line bg-white p-3 pb-10 shadow-pop transition-transform lg:static lg:translate-x-0 lg:shadow-none ${treeOpen ? "translate-x-0" : "-translate-x-full"} ${focus ? "lg:hidden" : ""}`}>
          <div className="px-2.5 pb-3 pt-1"><b className="block text-[15px] text-navy">{props.courseTitle}</b><small className="text-ink-3">{files.length} lessons · {done.size} completed</small></div>
          {tree.map((n) => renderNode(n))}
        </aside>
        {treeOpen && <button aria-label="Close lessons" onClick={() => setTreeOpen(false)} className="absolute inset-0 z-10 bg-navy/40 lg:hidden" />}

        <div ref={stageRef} onScroll={onScroll} className="relative min-w-0 flex-1 overflow-auto px-3 py-5 pb-24">
          {resumed && <div className="pop sticky top-0 z-10 mx-auto mb-3 w-fit rounded-full bg-navy px-4 py-2 text-[13px] text-white shadow-pop">Resumed where you left off</div>}
          <div className="mx-auto flex flex-col items-center gap-5">
            {file.noPreview ? (
              <div className="card mt-10 max-w-md p-8 text-center"><Presentation className="mx-auto mb-3 text-[#f08a24]" size={36} /><b>Preview isn&apos;t available yet</b><p className="mt-1 text-sm text-ink-2">This presentation can&apos;t be displayed on this server. Ask your instructor to share it as a PDF.</p></div>
            ) : file.kind === "IMAGE" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={file.id} src={`/api/learn/${token}/file/${file.id}`} alt={file.name} onLoad={restoreScroll} draggable={false} className="max-w-none rounded-md bg-white p-3 shadow-pop" style={{ width: `min(${Math.round(900 * zoom)}px, ${Math.round(100 * zoom)}%)` }} />
            ) : file.kind === "AUDIO" || file.kind === "VIDEO" ? (
              <MediaView key={file.id} url={`/api/learn/${token}/file/${file.id}`} video={file.kind === "VIDEO"} name={file.name} start={progMap.current.get(file.id)?.position ?? 0} onProgress={(p) => save(file.id, p, 1)} />
            ) : file.kind === "TEXT" ? (
              <TextView key={file.id} url={`/api/learn/${token}/file/${file.id}`} zoom={zoom} onReady={restoreScroll} />
            ) : file.kind === "DOCX" && !file.noPreview && /\.docx$/i.test(file.name) ? (
              <iframe key={file.id} title={file.name} sandbox="" src={`/api/learn/${token}/file/${file.id}`} onLoad={restoreScroll} className="h-[2000px] w-full max-w-[880px] rounded-md border-0 bg-white shadow-pop" style={{ zoom }} />
            ) : (
              <PdfView key={file.id} url={`/api/learn/${token}/file/${file.id}`} zoom={zoom} onPages={(n) => setPage({ cur: 1, total: n })} onReady={restoreScroll} />
            )}
            <div className="flex gap-2.5">
              <button className="btn btn-ghost btn-sm" disabled={idx <= 0} onClick={() => go(-1)}><ChevronLeft size={15} /> Previous</button>
              <button className="btn btn-primary btn-sm" disabled={idx >= files.length - 1} onClick={() => go(1)}>Next lesson <ChevronRight size={15} /></button>
            </div>
          </div>
          {wmUrl && <div aria-hidden className="pointer-events-none fixed inset-0 z-[5] opacity-[0.1]" style={{ backgroundImage: wmUrl, backgroundSize: "420px 260px" }} />}
        </div>
      </div>

      {!focus && <div className="flex h-8 shrink-0 items-center gap-4 border-t border-line bg-white px-4 text-xs text-ink-2"><span className="flex items-center gap-1.5 text-[#0e9f6e]"><ShieldCheck size={13} /> Protected view</span><span className="hidden sm:inline">Signed in as {props.holder} · Session {props.sessionTag}</span><span className="ml-auto">Your reading position is saved automatically</span></div>}
    </div>
  );
}

/* ---------- Audio / video ---------- */
function MediaView({ url, video, name, start, onProgress }: { url: string; video: boolean; name: string; start: number; onProgress: (p: number) => void }) {
  const props = {
    src: url,
    controls: true,
    preload: "metadata" as const,
    controlsList: "nodownload noplaybackrate" as const,
    disablePictureInPicture: true,
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
    onLoadedMetadata: (e: React.SyntheticEvent<HTMLMediaElement>) => {
      const m = e.currentTarget;
      if (start > 0.01 && start < 0.97 && isFinite(m.duration)) m.currentTime = start * m.duration;
    },
    onTimeUpdate: (e: React.SyntheticEvent<HTMLMediaElement>) => {
      const m = e.currentTarget;
      if (m.duration > 0 && isFinite(m.duration)) onProgress(Math.min(1, m.currentTime / m.duration));
    },
    onEnded: () => onProgress(1),
  };
  if (video) return <video {...props} playsInline className="w-full max-w-[960px] rounded-md bg-black shadow-pop" />;
  return (
    <div className="card w-full max-w-[640px] p-8 text-center">
      <span className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand to-sky-400 text-white"><Music size={28} /></span>
      <b className="mb-4 block break-words">{name}</b>
      <audio {...props} className="w-full" />
    </div>
  );
}

/* ---------- Plain text ---------- */
function TextView({ url, zoom, onReady }: { url: string; zoom: number; onReady: () => void }) {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => { fetch(url, { credentials: "same-origin" }).then((r) => r.text()).then((x) => { setT(x); setTimeout(onReady, 0); }).catch(() => setT("Couldn't load this file.")); }, [url, onReady]);
  return <div className="w-full max-w-[880px] rounded-md bg-white p-8 shadow-pop" style={{ fontSize: `${14 * zoom}px` }}>{t === null ? <Loader2 className="animate-spin text-brand" /> : <pre className="whitespace-pre-wrap font-mono leading-7 text-[#2a3654]">{t}</pre>}</div>;
}

/* ---------- PDF (pdf.js canvases; no browser toolbar, no download button) ---------- */
function PdfView({ url, zoom, onPages, onReady }: { url: string; zoom: number; onPages: (n: number) => void; onReady: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    let doc: import("pdfjs-dist").PDFDocumentProxy | null = null;
    const observers: IntersectionObserver[] = [];
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        doc = await pdfjs.getDocument({ url, withCredentials: true, isEvalSupported: false }).promise;
        if (cancelled || !wrap.current) return;
        const host = wrap.current;
        host.innerHTML = "";
        const first = await doc.getPage(1);
        const base = first.getViewport({ scale: 1 });
        const avail = Math.min(host.parentElement?.clientWidth ?? 900, 920) - 8;
        const cssW = Math.max(240, avail * zoom);
        const scale = cssW / base.width;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        onPages(doc.numPages);
        const io = new IntersectionObserver((entries) => {
          for (const en of entries) {
            if (!en.isIntersecting) continue;
            const el = en.target as HTMLDivElement;
            if (el.dataset.done) continue;
            el.dataset.done = "1";
            const n = Number(el.dataset.n);
            doc!.getPage(n).then(async (pg) => {
              const vp = pg.getViewport({ scale: scale * dpr });
              const c = document.createElement("canvas");
              c.width = vp.width; c.height = vp.height;
              c.style.width = `${vp.width / dpr}px`; c.style.height = `${vp.height / dpr}px`;
              el.style.height = `${vp.height / dpr}px`;
              el.replaceChildren(c);
              await pg.render({ canvasContext: c.getContext("2d")!, viewport: vp }).promise;
            }).catch(() => undefined);
          }
        }, { root: null, rootMargin: "900px 0px" });
        observers.push(io);
        for (let n = 1; n <= doc.numPages; n++) {
          const d = document.createElement("div");
          d.dataset.n = String(n);
          d.className = "mx-auto mb-4 overflow-hidden rounded-sm bg-white shadow-[0_2px_6px_rgba(11,31,75,.08),0_16px_40px_rgba(11,31,75,.1)]";
          d.style.width = `${cssW}px`;
          d.style.height = `${(base.height / base.width) * cssW}px`;
          host.appendChild(d);
          io.observe(d);
        }
        setState("ready");
        setTimeout(onReady, 350);
      } catch (e) {
        if (!cancelled) { setErr((e as Error).message || "Couldn't open this document"); setState("error"); }
      }
    })();
    return () => { cancelled = true; observers.forEach((o) => o.disconnect()); doc?.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, zoom]);

  return (
    <div className="w-full">
      {state === "loading" && <div className="grid place-items-center py-24 text-brand"><Loader2 className="animate-spin" size={28} /></div>}
      {state === "error" && <div className="card mx-auto mt-10 max-w-md p-8 text-center"><b>Couldn&apos;t open this lesson</b><p className="mt-1 text-sm text-ink-2">{err}</p></div>}
      <div ref={wrap} />
    </div>
  );
}
