"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BookOpen, Clock, Lock, QrCode, Search, Play } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import { Logo, timeAgo, fmtDate } from "@/components/ui";

type Item = { token: string; title: string; description: string; category: string; instructor: string; total: number; done: number; lastName: string | null; lastAt: string | null; state: string; expiresAt: string | null; hue: number };
const HUES = ["from-[#1d4ed8] to-[#38bdf8]", "from-navy to-[#3b82f6]", "from-[#0e7490] to-[#67e8f9]", "from-[#4338ca] to-[#a5b4fc]", "from-[#1e40af] to-[#93c5fd]"];

export default function Dashboard({ items, name }: { items: Item[]; name: string }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const cats = useMemo(() => ["All", ...Array.from(new Set(items.map((i) => i.category)))], [items]);
  const list = items.filter((i) => (cat === "All" || i.category === cat) && (i.title + i.description + i.category).toLowerCase().includes(q.toLowerCase()));
  const resume = items.filter((i) => i.lastAt && i.state === "ok").sort((a, b) => +new Date(b.lastAt!) - +new Date(a.lastAt!))[0];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-4 px-5">
          <Link href="/"><Logo /></Link>
          <div className="flex-1 sm:hidden" />
          <ThemeToggle className="sm:order-last" />
          <div className="relative mx-auto hidden max-w-md flex-1 sm:block">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
            <input className="input pl-10" placeholder="Search your courses" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search courses" />
          </div>
          {name && <span className="ml-auto hidden items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3 py-1.5 text-[13px] text-ink-2 md:flex"><span className="h-2 w-2 rounded-full bg-[#0e9f6e]" />{name}</span>}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 pb-20 pt-8">
        {items.length === 0 ? (
          <div className="card mx-auto mt-10 max-w-lg p-10 text-center rise">
            <span className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-sky-100 text-brand"><QrCode size={30} /></span>
            <h1 className="text-2xl font-extrabold text-navy">Scan your QR code to begin</h1>
            <p className="mt-2 text-ink-2">Courses appear here after you open them with the QR code and password your instructor gave you.</p>
          </div>
        ) : (
          <>
            <section className="relative mb-8 grid items-center gap-6 overflow-hidden rounded-3xl bg-gradient-to-br from-navy to-navy-3 p-7 text-white md:grid-cols-[1.3fr_1fr] md:p-9 rise">
              <div className="pointer-events-none absolute -right-28 -top-44 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,.35),transparent_65%)]" />
              <div className="relative">
                <h1 className="text-3xl font-extrabold tracking-tight">{name ? `Welcome back, ${name.split(" ")[0]}` : "Welcome back"}</h1>
                <p className="mt-1.5 text-[#c4d3f3]">{items.length} course{items.length === 1 ? "" : "s"} available to you.</p>
              </div>
              {resume && (
                <Link href={`/learn/${resume.token}`} className="relative rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur transition hover:bg-white/15">
                  <small className="text-xs font-bold uppercase tracking-widest text-[#aebfe3]">Continue reading</small>
                  <b className="mt-1 block text-lg">{resume.title}</b>
                  <p className="mb-3 mt-0.5 text-sm text-[#c4d3f3]">{resume.lastName}</p>
                  <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/15"><i className="block h-full rounded-full bg-gradient-to-r from-sky-300 to-blue-500" style={{ width: `${resume.total ? (resume.done / resume.total) * 100 : 0}%` }} /></div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold"><Play size={14} /> Resume</span>
                </Link>
              )}
            </section>

            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold text-navy">Your courses</h2>
              <div className="flex gap-2 overflow-x-auto pb-1">{cats.map((c) => (
                <button key={c} onClick={() => setCat(c)} className={`whitespace-nowrap rounded-full border px-4 py-2 text-[13.5px] font-semibold transition ${cat === c ? "border-navy bg-navy text-white" : "border-line bg-white text-ink-2 hover:border-sky-200 hover:text-brand"}`}>{c}</button>
              ))}</div>
            </div>
            <div className="relative mb-5 sm:hidden"><Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3" /><input className="input pl-10" placeholder="Search your courses" value={q} onChange={(e) => setQ(e.target.value)} /></div>

            {list.length === 0 ? <p className="card p-10 text-center text-ink-2">No courses match your search.</p> : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((c) => {
                  const ok = c.state === "ok";
                  const pct = c.total ? Math.round((c.done / c.total) * 100) : 0;
                  return (
                    <Link key={c.token} href={ok ? `/learn/${c.token}` : `/a/${c.token}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-pop">
                      <div className={`relative grid h-36 place-items-center bg-gradient-to-br ${HUES[c.hue]} text-white/90`}>
                        <BookOpen size={44} strokeWidth={1.4} />
                        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[11.5px] font-bold text-navy">{c.category}</span>
                        {!ok && <span className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full bg-navy/70"><Lock size={14} /></span>}
                      </div>
                      <div className="flex flex-1 flex-col gap-1.5 p-5">
                        <h3 className="font-bold leading-snug">{c.title}</h3>
                        {c.description && <p className="line-clamp-2 text-[13.5px] text-ink-2">{c.description}</p>}
                        <div className="mt-auto pt-3">
                          {ok ? (<>
                            <div className="h-1.5 overflow-hidden rounded-full bg-sky-100"><i className="block h-full rounded-full bg-brand" style={{ width: `${pct}%` }} /></div>
                            <div className="mt-2 flex justify-between text-xs text-ink-3"><span>{c.done}/{c.total} lessons</span><span className="flex items-center gap-1"><Clock size={12} />{c.lastAt ? timeAgo(c.lastAt) : "Not started"}</span></div>
                          </>) : <span className="badge badge-warn">{c.state === "expired" ? `Expired ${fmtDate(c.expiresAt)}` : "Access paused"}</span>}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
