"use client";

import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2, AlertCircle } from "lucide-react";

export default function UnlockForm({ token }: { token: string }) {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [shake, setShake] = useState(0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!pw) { setErr("Enter the password"); setShake((s) => s + 1); return; }
    setBusy(true); setErr("");
    try {
      const res = await fetch(`/api/access/${token}/unlock`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't unlock this course");
      window.location.href = data.redirect;
    } catch (e) {
      setErr((e as Error).message); setShake((s) => s + 1); setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} key={shake} className={shake ? "shake" : ""} noValidate>
      {err && <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#fde8e6] px-3.5 py-3 text-[13.5px] font-medium text-[#d9362b]"><AlertCircle size={16} className="mt-0.5 shrink-0" />{err}</div>}
      <label className="label" htmlFor="pw">Password</label>
      <div className="relative">
        <KeyRound size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
        <input id="pw" className="input pl-10 pr-11" type={show ? "text" : "password"} autoComplete="off" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Enter your password" />
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-sky-100">{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
      </div>
      <button className="btn btn-primary btn-lg mt-5 w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={18} /> : "Unlock course"}</button>
    </form>
  );
}
