"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Shield, Users, HardDrive } from "lucide-react";
import { api, fmtBytes, fmtDate, Modal, Switch, useToast } from "@/components/ui";

type Settings = { watermark: boolean; blockRightClick: boolean; maxAttempts: number; lockMinutes: number; storageLimitGb: number };
type Adm = { id: string; name: string; email: string; role: string; disabled: boolean; lastLoginAt: string | null };
type Limits = { zipMb: number; uncompressedMb: number; fileMb: number; entries: number; ratio: number; adminMin: number; studentMin: number; clam: boolean };

export default function SettingsView({ me, settings, admins, disk, limits }: { me: { id: string; role: string }; settings: Settings; admins: Adm[]; disk: number; limits: Limits }) {
  const [tab, setTab] = useState("account");
  const tabs = [["account", "Password", KeyRound], ["admins", "Administrators", Users], ["storage", "Storage", HardDrive], ["security", "Security", Shield]] as const;
  return (
    <>
      <div className="mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map(([k, l, I]) => <button key={k} onClick={() => setTab(k)} className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${tab === k ? "border-brand text-brand" : "border-transparent text-ink-2"}`}><I size={16} />{l}</button>)}
      </div>
      {tab === "account" && <Account />}
      {tab === "admins" && <Admins me={me} admins={admins} />}
      {tab === "storage" && <Storage settings={settings} disk={disk} limits={limits} canEdit={me.role === "OWNER" || me.role === "ADMIN"} />}
      {tab === "security" && <Security settings={settings} limits={limits} canEdit={me.role === "OWNER" || me.role === "ADMIN"} />}
    </>
  );
}

function Account() {
  const toast = useToast();
  const [f, setF] = useState({ current: "", next: "", again: "" });
  const [err, setErr] = useState("");
  const score = Math.min(4, [f.next.length >= 12, /[a-z]/.test(f.next) && /[A-Z]/.test(f.next), /\d/.test(f.next), /[^A-Za-z0-9]/.test(f.next) || f.next.length >= 16].filter(Boolean).length);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (f.next !== f.again) return setErr("The new passwords don't match.");
    try { await api("/api/admin/password", "POST", { current: f.current, next: f.next }); toast("Password changed"); setF({ current: "", next: "", again: "" }); } catch (e) { setErr((e as Error).message); }
  }
  return (
    <form onSubmit={save} className="card max-w-lg p-6">
      <h2 className="mb-4 font-bold">Change your password</h2>
      <div className="mb-4"><label className="label">Current password</label><input className="input" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required /></div>
      <div className="mb-4"><label className="label">New password</label><input className="input" type="password" autoComplete="new-password" value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} required />
        <div className="mt-2 flex gap-1.5">{[1, 2, 3, 4].map((i) => <i key={i} className={`h-1.5 flex-1 rounded ${score >= i ? (score <= 1 ? "bg-[#d9362b]" : score === 2 ? "bg-[#f59e0b]" : "bg-[#0e9f6e]") : "bg-line"}`} />)}</div>
        <p className="mt-1.5 text-xs text-ink-3">At least 12 characters with upper case, lower case and a number.</p></div>
      <div className="mb-5"><label className="label">Repeat new password</label><input className="input" type="password" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} required /></div>
      {err && <p role="alert" className="mb-4 text-[13.5px] font-medium text-[#d9362b]">{err}</p>}
      <button className="btn btn-primary">Update password</button>
      <p className="mt-3 text-xs text-ink-3">Other devices are signed out when you change your password.</p>
    </form>
  );
}

function Admins({ me, admins }: { me: { id: string; role: string }; admins: Adm[] }) {
  const router = useRouter();
  const toast = useToast();
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "EDITOR" });
  const [err, setErr] = useState("");
  const owner = me.role === "OWNER";
  const [editing, setEditing] = useState<Adm | null>(null);
  const [ef, setEf] = useState({ name: "", email: "", password: "" });
  const startEdit = (a: Adm) => { setErr(""); setEf({ name: a.name, email: a.email, password: "" }); setEditing(a); };
  async function saveEdit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try {
      await api("/api/admin/admins", "PATCH", { id: editing!.id, name: ef.name, email: ef.email, ...(ef.password ? { newPassword: ef.password } : {}) });
      toast("Administrator updated"); setEditing(null); router.refresh();
    } catch (e) { setErr((e as Error).message); }
  }
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    try { await api("/api/admin/admins", "POST", f); toast("Administrator added"); setAdd(false); setF({ name: "", email: "", password: "", role: "EDITOR" }); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  async function patch(id: string, body: object) { try { await api("/api/admin/admins", "PATCH", { id, ...body }); toast("Updated"); router.refresh(); } catch (e) { toast((e as Error).message); } }
  return (
    <div className="card max-w-3xl p-6">
      <div className="mb-2 flex items-center justify-between"><h2 className="font-bold">Administrators</h2>{owner && <button className="btn btn-primary btn-sm" onClick={() => setAdd(true)}>Add administrator</button>}</div>
      {admins.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center gap-3.5 border-t border-line py-3.5 first:border-0">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-brand text-sm font-bold text-white">{a.name.slice(0, 2).toUpperCase()}</span>
          <div className="min-w-0 flex-1"><b className="block">{a.name}{a.id === me.id && <span className="ml-2 text-xs font-normal text-ink-3">(you)</span>}</b><span className="text-[13px] text-ink-3">{a.email} · {a.lastLoginAt ? `Last sign-in ${fmtDate(a.lastLoginAt)}` : "Never signed in"}</span></div>
          {owner && <button className="btn btn-ghost btn-sm" onClick={() => startEdit(a)}>Edit</button>}
          {owner && a.role !== "OWNER" ? (
            <>
              <select className="input h-9 w-auto text-[13px]" value={a.role} onChange={(e) => patch(a.id, { role: e.target.value })} aria-label="Role"><option value="ADMIN">Administrator</option><option value="EDITOR">Content manager</option><option value="VIEWER">Viewer</option></select>
              <button className="btn btn-ghost btn-sm" onClick={() => patch(a.id, { disabled: !a.disabled })}>{a.disabled ? "Enable" : "Disable"}</button>
            </>
          ) : <span className="badge badge-blue capitalize">{a.role.toLowerCase()}</span>}
        </div>
      ))}
      {editing && (
        <Modal title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <form onSubmit={saveEdit}>
            <div className="mb-3"><label className="label">Name</label><input className="input" required value={ef.name} onChange={(e) => setEf({ ...ef, name: e.target.value })} /></div>
            <div className="mb-3"><label className="label">Email</label><input className="input" type="email" required value={ef.email} onChange={(e) => setEf({ ...ef, email: e.target.value })} /></div>
            <div className="mb-4"><label className="label">New password <span className="font-normal text-ink-3">(leave blank to keep)</span></label><input className="input" type="text" autoComplete="off" value={ef.password} onChange={(e) => setEf({ ...ef, password: e.target.value })} /><p className="mt-1.5 text-xs text-ink-3">At least 12 characters with upper case, lower case and a number. They will be signed out.</p></div>
            {err && <p role="alert" className="mb-3 text-[13.5px] font-medium text-[#d9362b]">{err}</p>}
            <button className="btn btn-primary w-full">Save changes</button>
          </form>
        </Modal>
      )}
      {add && (
        <Modal title="Add administrator" onClose={() => setAdd(false)}>
          <form onSubmit={create}>
            <div className="mb-3"><label className="label">Name</label><input className="input" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div className="mb-3"><label className="label">Email</label><input className="input" type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
            <div className="mb-3"><label className="label">Temporary password</label><input className="input" type="text" autoComplete="off" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></div>
            <div className="mb-4"><label className="label">Role</label><select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="ADMIN">Administrator</option><option value="EDITOR">Content manager</option><option value="VIEWER">Viewer (read-only)</option></select></div>
            {err && <p role="alert" className="mb-3 text-[13.5px] font-medium text-[#d9362b]">{err}</p>}
            <button className="btn btn-primary w-full">Add administrator</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function Storage({ settings, disk, limits, canEdit }: { settings: Settings; disk: number; limits: Limits; canEdit: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [gb, setGb] = useState(settings.storageLimitGb);
  const rows = [["Private storage in use", fmtBytes(disk)], ["Max ZIP upload", `${limits.zipMb.toLocaleString()} MB`], ["Max extracted size", `${limits.uncompressedMb.toLocaleString()} MB`], ["Max single file", `${limits.fileMb} MB`], ["Max files per ZIP", limits.entries.toLocaleString()], ["Max compression ratio", `${limits.ratio}:1`]];
  async function save() { try { await api("/api/admin/settings", "PUT", { storageLimitGb: gb }); toast("Storage limit saved"); router.refresh(); } catch (e) { toast((e as Error).message); } }
  return (
    <div className="grid max-w-4xl items-start gap-5 md:grid-cols-2">
      <div className="card p-6"><h2 className="mb-3 font-bold">Storage</h2>{rows.map(([k, v]) => <div key={k} className="flex justify-between border-t border-line py-2.5 text-sm first:border-0"><span className="text-ink-2">{k}</span><b>{v}</b></div>)}<p className="mt-3 text-xs text-ink-3">Files live in a private folder on the server and are never served directly. Limits are set in the server environment file.</p></div>
      <div className="card p-6"><h2 className="mb-3 font-bold">Capacity warning</h2><label className="label">Storage limit (GB)</label><input className="input mb-4" type="number" min={1} value={gb} disabled={!canEdit} onChange={(e) => setGb(Number(e.target.value))} /><button className="btn btn-primary" disabled={!canEdit} onClick={save}>Save</button></div>
    </div>
  );
}

function Security({ settings, limits, canEdit }: { settings: Settings; limits: Limits; canEdit: boolean }) {
  const toast = useToast();
  const router = useRouter();
  const [s, setS] = useState(settings);
  async function save(next: Settings) {
    setS(next);
    try { await api("/api/admin/settings", "PUT", { watermark: next.watermark, blockRightClick: next.blockRightClick, maxAttempts: next.maxAttempts, lockMinutes: next.lockMinutes }); toast("Security settings saved"); router.refresh(); } catch (e) { toast((e as Error).message); }
  }
  const Row = ({ t, d, children }: { t: string; d: string; children: React.ReactNode }) => <div className="flex items-center justify-between gap-4 border-t border-line py-4 first:border-0"><div><b className="block text-sm">{t}</b><small className="text-[13px] text-ink-3">{d}</small></div>{children}</div>;
  return (
    <div className="grid max-w-4xl items-start gap-5 md:grid-cols-2">
      <div className="card p-6">
        <h2 className="mb-1 font-bold">Reading protection</h2>
        <Row t="Student watermark" d="Shows the person's name and session on every page."><Switch on={s.watermark} onChange={(v) => canEdit && save({ ...s, watermark: v })} label="Watermark" /></Row>
        <Row t="Block right-click and copy" d="Discourages saving or copying from the viewer."><Switch on={s.blockRightClick} onChange={(v) => canEdit && save({ ...s, blockRightClick: v })} label="Block right click" /></Row>
        <p className="mt-2 rounded-xl bg-sky-50 p-3 text-xs text-ink-2">These measures reduce casual copying. Anything shown on a screen can still be photographed, so treat them as deterrents, not guarantees.</p>
      </div>
      <div className="card p-6">
        <h2 className="mb-3 font-bold">Sign-in protection</h2>
        <div className="mb-4 grid grid-cols-2 gap-4">
          <div><label className="label">Wrong attempts allowed</label><input className="input" type="number" min={3} max={20} value={s.maxAttempts} disabled={!canEdit} onChange={(e) => setS({ ...s, maxAttempts: Number(e.target.value) })} /></div>
          <div><label className="label">Lock for (minutes)</label><input className="input" type="number" min={1} max={1440} value={s.lockMinutes} disabled={!canEdit} onChange={(e) => setS({ ...s, lockMinutes: Number(e.target.value) })} /></div>
        </div>
        <button className="btn btn-primary mb-5" disabled={!canEdit} onClick={() => save(s)}>Save</button>
        {[["Admin session", `${limits.adminMin} min`], ["Student session", `${limits.studentMin} min`], ["Malware scan (ClamAV)", limits.clam ? "On" : "Off"], ["Passwords", "Argon2id hashed"]].map(([k, v]) => <div key={k} className="flex justify-between border-t border-line py-2.5 text-sm"><span className="text-ink-2">{k}</span><b>{v}</b></div>)}
      </div>
    </div>
  );
}
