"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, CalendarClock, Copy, KeyRound, Mail, MessageCircle, MoreHorizontal, Plus, QrCode, RefreshCw, RotateCcw, Search, Trash2 } from "lucide-react";
import { api, fmtDate, Modal, timeAgo, useToast } from "./ui";

export type GrantRow = {
  id: string; token: string; holderName: string; contact: string | null; courseId: string; courseTitle: string;
  enabled: boolean; revokedAt: string | null; expiresAt: string | null; createdAt: string;
  opens: number; lastSeen: string | null; sessions: number;
};
export type CourseOpt = { id: string; title: string };

const stateOf = (g: GrantRow) => (g.revokedAt ? "revoked" : !g.enabled ? "paused" : g.expiresAt && new Date(g.expiresAt) < new Date() ? "expired" : g.opens === 0 && g.sessions === 0 ? "unopened" : "active");
const BADGE = { active: ["badge-ok", "Active"], unopened: ["badge-warn", "Not opened"], expired: ["badge-bad", "Expired"], revoked: ["badge-bad", "Revoked"], paused: ["badge-gray", "Paused"] } as const;

export function GrantsTable({ rows, courses, showCourse = true, courseId }: { rows: GrantRow[]; courses: CourseOpt[]; showCourse?: boolean; courseId?: string }) {
  const router = useRouter();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [share, setShare] = useState(false);
  const [qr, setQr] = useState<{ g: { id: string; token: string; holderName: string }; url: string; password?: string } | null>(null);
  const [edit, setEdit] = useState<GrantRow | null>(null);
  const list = rows.filter((r) => (r.holderName + r.contact + r.courseTitle).toLowerCase().includes(q.toLowerCase()));
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  async function act(fn: () => Promise<unknown>, msg: string) {
    try { await fn(); toast(msg); router.refresh(); } catch (e) { toast((e as Error).message); }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] max-w-sm flex-1"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" /><input className="input pl-10" placeholder="Search people or courses" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /></div>
        <button className="btn btn-primary ml-auto" onClick={() => setShare(true)}><Plus size={17} /> Share access</button>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead><tr><th className="th">Person</th>{showCourse && <th className="th">Course</th>}<th className="th">Opens</th><th className="th">Last seen</th><th className="th">Expires</th><th className="th">Status</th><th className="th text-right">Actions</th></tr></thead>
          <tbody>
            {list.map((g) => {
              const st = stateOf(g);
              return (
                <tr key={g.id} className="hover:bg-sky-50/60">
                  <td className="td"><b className="block">{g.holderName}</b><span className="text-xs text-ink-3">{g.contact ?? "No contact"}</span></td>
                  {showCourse && <td className="td text-ink-2">{g.courseTitle}</td>}
                  <td className="td font-semibold">{g.opens}</td>
                  <td className="td text-ink-2">{g.lastSeen ? timeAgo(g.lastSeen) : "Never"}</td>
                  <td className="td text-ink-2">{fmtDate(g.expiresAt)}</td>
                  <td className="td"><span className={`badge ${BADGE[st][0]}`}>{BADGE[st][1]}</span></td>
                  <td className="td">
                    <div className="flex justify-end gap-1">
                      <IconBtn label="Show QR code" onClick={() => setQr({ g, url: `${origin}/a/${g.token}` })}><QrCode size={17} /></IconBtn>
                      <IconBtn label="Edit access" onClick={() => setEdit(g)}><MoreHorizontal size={17} /></IconBtn>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!list.length && <tr><td className="td py-12 text-center text-ink-3" colSpan={7}>{rows.length ? "No matches." : "Nobody has access yet. Use “Share access” to send a QR code and password."}</td></tr>}
          </tbody>
        </table>
      </div>

      {share && <ShareModal courses={courses} courseId={courseId} onClose={() => setShare(false)} onCreated={(r) => { setShare(false); setQr(r); router.refresh(); }} />}
      {qr && <QrModal data={qr} onClose={() => setQr(null)} />}
      {edit && (
        <Modal title={edit.holderName} onClose={() => setEdit(null)} wide>
          <EditGrant g={edit} onShowQr={(r) => { setEdit(null); setQr(r); }} onDone={() => { setEdit(null); router.refresh(); }} act={act} />
        </Modal>
      )}
    </>
  );
}

const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} aria-label={label} title={label} className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 transition hover:bg-sky-100 hover:text-brand">{children}</button>
);

function EditGrant({ g, onDone, onShowQr, act }: { g: GrantRow; onDone: () => void; onShowQr: (r: { g: { id: string; token: string; holderName: string }; url: string; password?: string }) => void; act: (fn: () => Promise<unknown>, msg: string) => Promise<void> }) {
  const [name, setName] = useState(g.holderName);
  const [contact, setContact] = useState(g.contact ?? "");
  const [exp, setExp] = useState(g.expiresAt ? g.expiresAt.slice(0, 10) : "");
  const [busy, setBusy] = useState(false);
  const revoked = !!g.revokedAt;
  const origin = window.location.origin;

  const run = async (fn: () => Promise<unknown>, msg: string, close = true) => { setBusy(true); await act(fn, msg); setBusy(false); if (close) onDone(); };

  return (
    <div>
      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <div><label className="label">Name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="label">Email or phone</label><input className="input" value={contact} onChange={(e) => setContact(e.target.value)} /></div>
        <div><label className="label">Access expires</label><input className="input" type="date" value={exp} onChange={(e) => setExp(e.target.value)} /></div>
      </div>
      <button className="btn btn-primary mb-5" disabled={busy} onClick={() => run(() => api(`/api/admin/grants/${g.id}`, "PATCH", { holderName: name, contact: contact || null, expiresAt: exp || null }), "Saved")}>Save changes</button>
      <div className="grid gap-2 border-t border-line pt-4 sm:grid-cols-2">
        <button className="btn btn-ghost justify-start" disabled={busy} onClick={() => run(async () => { const r = await api<{ password: string }>(`/api/admin/grants/${g.id}`, "PUT"); onShowQr({ g, url: `${origin}/a/${g.token}`, password: r.password }); }, "New password created", false)}><KeyRound size={16} /> Reset password</button>
        <button className="btn btn-ghost justify-start" disabled={busy} onClick={() => run(async () => { const r = await api<{ url: string }>(`/api/admin/grants/${g.id}`, "PATCH", { regenerateToken: true }); onShowQr({ g: { ...g, token: r.url.split("/a/")[1] }, url: r.url }); }, "New QR code created", false)}><RefreshCw size={16} /> New QR code</button>
        {revoked
          ? <button className="btn btn-ghost justify-start" disabled={busy} onClick={() => run(() => api(`/api/admin/grants/${g.id}`, "PATCH", { revoke: false, enabled: true }), "Access restored")}><RotateCcw size={16} /> Restore access</button>
          : <button className="btn btn-ghost justify-start" disabled={busy} onClick={() => run(() => api(`/api/admin/grants/${g.id}`, "PATCH", { enabled: !g.enabled }), g.enabled ? "Access paused" : "Access resumed")}><CalendarClock size={16} /> {g.enabled ? "Pause access" : "Resume access"}</button>}
        {!revoked && <button className="btn btn-ghost justify-start text-[#d9362b]" disabled={busy} onClick={() => run(() => api(`/api/admin/grants/${g.id}`, "PATCH", { revoke: true }), "Access revoked")}><Ban size={16} /> Revoke access</button>}
        <button className="btn btn-ghost justify-start text-[#d9362b]" disabled={busy} onClick={() => confirm(`Delete ${g.holderName}'s access and reading history?`) && run(() => api(`/api/admin/grants/${g.id}`, "DELETE"), "Deleted")}><Trash2 size={16} /> Delete</button>
      </div>
      <p className="mt-4 text-xs text-ink-3">Resetting the password or QR code signs this person out everywhere.</p>
    </div>
  );
}

function ShareModal({ courses, courseId, onClose, onCreated }: { courses: CourseOpt[]; courseId?: string; onClose: () => void; onCreated: (r: { g: { id: string; token: string; holderName: string }; url: string; password: string }) => void }) {
  const [f, setF] = useState({ courseId: courseId ?? courses[0]?.id ?? "", holderName: "", contact: "", password: "", expiresAt: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try {
      const r = await api<{ id: string; password: string; url: string }>("/api/admin/grants", "POST", { courseId: f.courseId, holderName: f.holderName, contact: f.contact || null, password: f.password || undefined, expiresAt: f.expiresAt || null });
      onCreated({ g: { id: r.id, token: r.url.split("/a/")[1], holderName: f.holderName }, url: r.url, password: r.password });
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <Modal title="Share access" onClose={onClose} wide>
      {!courses.length ? <p className="text-ink-2">Create and upload a course first.</p> : (
        <form onSubmit={create}>
          <div className="mb-4"><label className="label">Course</label><select className="input" value={f.courseId} onChange={(e) => setF({ ...f, courseId: e.target.value })} disabled={!!courseId}>{courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></div>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <div><label className="label">Person&apos;s name</label><input className="input" required value={f.holderName} onChange={(e) => setF({ ...f, holderName: e.target.value })} placeholder="Ahmed Ali" /></div>
            <div><label className="label">Email or phone <span className="font-normal text-ink-3">(optional)</span></label><input className="input" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></div>
            <div><label className="label">Password <span className="font-normal text-ink-3">(blank = generate)</span></label><input className="input" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} minLength={8} autoComplete="off" /></div>
            <div><label className="label">Access expires <span className="font-normal text-ink-3">(optional)</span></label><input className="input" type="date" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></div>
          </div>
          {err && <p role="alert" className="mb-3 text-[13.5px] font-medium text-[#d9362b]">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>Create QR code and password</button>
        </form>
      )}
    </Modal>
  );
}

function QrModal({ data, onClose }: { data: { g: { id: string; holderName: string }; url: string; password?: string }; onClose: () => void }) {
  const toast = useToast();
  const msg = `Hello ${data.g.holderName.split(" ")[0]}, open your course here: ${data.url}${data.password ? `\nPassword: ${data.password}` : ""}`;
  const copy = (t: string, m: string) => navigator.clipboard.writeText(t).then(() => toast(m)).catch(() => toast("Couldn't copy"));
  return (
    <Modal title={`QR code · ${data.g.holderName}`} onClose={onClose}>
      <div className="mx-auto mb-4 max-w-[240px] rounded-2xl border border-line p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/admin/grants/${data.g.id}/qr?v=${encodeURIComponent(data.url)}`} alt="QR code" className="w-full" />
      </div>
      <label className="label">Link</label>
      <div className="mb-4 flex gap-2"><input className="input font-mono text-[13px]" readOnly value={data.url} /><button className="btn btn-ghost" onClick={() => copy(data.url, "Link copied")} aria-label="Copy link"><Copy size={16} /></button></div>
      {data.password ? (
        <>
          <label className="label">Password <span className="font-normal text-[#b7791f]">— shown only now</span></label>
          <div className="mb-4 flex gap-2"><input className="input font-mono" readOnly value={data.password} /><button className="btn btn-ghost" onClick={() => copy(data.password!, "Password copied")} aria-label="Copy password"><Copy size={16} /></button></div>
          <div className="flex flex-wrap gap-2">
            <a className="btn btn-soft" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(msg)}`}><MessageCircle size={16} /> WhatsApp</a>
            <a className="btn btn-soft" href={`mailto:?subject=${encodeURIComponent("Your course access")}&body=${encodeURIComponent(msg)}`}><Mail size={16} /> Email</a>
            <button className="btn btn-ghost" onClick={() => copy(msg, "Message copied")}><Copy size={16} /> Copy message</button>
          </div>
        </>
      ) : <p className="text-sm text-ink-2">Passwords are stored encrypted and can&apos;t be shown again. Use “Reset password” to create a new one.</p>}
    </Modal>
  );
}
