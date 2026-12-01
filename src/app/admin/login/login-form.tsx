"use client";

import { useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const res = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pw }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setErr(data.error ?? "Couldn't sign in"); setBusy(false); return; }
    window.location.href = "/admin";
  }

  return (
    <form onSubmit={submit}>
      {err && <div role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl bg-[#fde8e6] px-3.5 py-3 text-[13.5px] font-medium text-[#d9362b]"><AlertCircle size={16} className="mt-0.5 shrink-0" />{err}</div>}
      <div className="mb-4"><label className="label" htmlFor="em">Email</label><input id="em" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" required /></div>
      <div className="mb-5"><label className="label" htmlFor="pw">Password</label><input id="pw" className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
      <button className="btn btn-primary btn-lg w-full" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={18} /> : "Sign in"}</button>
    </form>
  );
}
