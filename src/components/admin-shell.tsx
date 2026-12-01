"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Activity, BookOpen, LayoutDashboard, LogOut, Menu, Settings, Upload, Users } from "lucide-react";
import ThemeToggle from "./theme-toggle";
import { Logo, ToastProvider, api, fmtBytes, setCsrf } from "./ui";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/courses/new", label: "Upload ZIP", icon: Upload },
  { href: "/admin/courses", label: "Courses", icon: BookOpen, exact: true },
  { href: "/admin/users", label: "Users & access", icon: Users },
  { href: "/admin/activity", label: "Access log", icon: Activity },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export default function AdminShell({ admin, csrf, storage, children }: { admin: { name: string; email: string; role: string }; csrf: string; storage: { used: number; limit: number }; children: React.ReactNode }) {
  setCsrf(csrf);
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const pct = Math.min(100, (storage.used / storage.limit) * 100);

  async function logout() {
    await api("/api/admin/logout", "POST").catch(() => undefined);
    router.replace("/admin/login");
    router.refresh();
  }

  return (
    <ToastProvider>
      <div className="min-h-screen lg:grid lg:grid-cols-[268px_1fr]">
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-[268px] flex-col gap-1 bg-navy p-4 text-[#c3d1ee] transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
          <div className="px-2 pb-5 pt-1"><Logo light /></div>
          {NAV.map((n) => {
            const on = n.exact ? path === n.href : path.startsWith(n.href) && !(n.href === "/admin/courses" && path === "/admin/courses/new");
            const active = n.href === "/admin/courses/new" ? path === n.href : on;
            return (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? "bg-brand text-white shadow-[0_8px_20px_rgba(37,99,235,.35)]" : "hover:bg-white/10 hover:text-white"}`}>
                <n.icon size={18} /> {n.label}
              </Link>
            );
          })}
          <div className="flex-1" />
          <div className="rounded-2xl bg-white/[0.07] p-3.5">
            <div className="mb-2 flex justify-between text-[12.5px] text-[#aebfe3]"><span>Storage</span><b className="text-white">{fmtBytes(storage.used)} / {fmtBytes(storage.limit)}</b></div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/15"><i className="block h-full rounded-full bg-gradient-to-r from-sky-300 to-blue-500" style={{ width: `${pct}%` }} /></div>
          </div>
          <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-white/[0.06] p-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-brand text-[13px] font-bold text-white">{admin.name.slice(0, 2).toUpperCase()}</span>
            <div className="min-w-0 flex-1"><b className="block truncate text-[13.5px] text-white">{admin.name}</b><span className="text-xs capitalize text-[#93a8d6]">{admin.role.toLowerCase()}</span></div>
            <ThemeToggle className="!h-8 !w-8 !text-[#aebfe3] hover:!bg-white/10 hover:!text-white" />
            <button onClick={logout} aria-label="Sign out" className="grid h-8 w-8 place-items-center rounded-lg text-[#aebfe3] hover:bg-white/10 hover:text-white"><LogOut size={16} /></button>
          </div>
        </aside>
        {open && <button aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-navy/50 lg:hidden" />}
        <div className="min-w-0">
          <div className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-white/90 px-4 backdrop-blur-xl lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-sky-100"><Menu size={20} /></button>
            <Logo size={28} />
            <div className="flex-1" /><ThemeToggle />
          </div>
          <main className="mx-auto max-w-[1280px] px-4 pb-16 pt-7 sm:px-7">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-[28px] font-extrabold tracking-tight text-navy">{title}</h1>{sub && <p className="mt-1 text-ink-2">{sub}</p>}</div>
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </div>
  );
}
