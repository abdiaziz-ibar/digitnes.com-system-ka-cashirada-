"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";

/* ---------- API helper with CSRF ---------- */
let csrf = "";
export const setCsrf = (t: string) => { csrf = t; };
export const getCsrf = () => csrf;

export async function api<T = Record<string, unknown>>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", "x-csrf-token": csrf },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error ?? "Something went wrong");
  return data as T;
}

/* ---------- Toasts ---------- */
const ToastCtx = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<{ id: number; msg: string }[]>([]);
  const n = useRef(0);
  const push = useCallback((msg: string) => {
    const id = ++n.current;
    setItems((x) => [...x, { id, msg }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-5 right-5 z-[200] grid gap-2" role="status" aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className="pop flex items-center gap-2.5 rounded-xl bg-navy px-4 py-3 text-sm text-white shadow-pop">
            <Check size={16} className="text-sky-200" /> {i.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-navy/55 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`pop max-h-[92vh] w-full overflow-auto rounded-2xl bg-white shadow-pop ${wide ? "max-w-xl" : "max-w-md"}`}>
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h3 className="text-lg font-bold">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 hover:bg-sky-100"><X size={18} /></button>
        </div>
        <div className="p-6">{children}</div>
        {footer && <div className="flex justify-end gap-2.5 rounded-b-2xl border-t border-line bg-sky-50/50 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      className={`relative h-6 w-[42px] shrink-0 rounded-full transition ${on ? "bg-brand" : "bg-[#cfd8e8]"}`}>
      <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-all ${on ? "left-[21px]" : "left-[3px]"}`} />
    </button>
  );
}

export function Logo({ light = false, size = 36 }: { light?: boolean; size?: number }) {
  return (
    <span className={`inline-flex items-center gap-2.5 text-[17px] font-extrabold tracking-tight ${light ? "text-white" : "text-navy"}`}>
      <span style={{ width: size, height: size }} className="grid place-items-center rounded-xl bg-gradient-to-br from-brand to-sky-400 text-white shadow-[0_6px_14px_rgba(37,99,235,.35)]">
        <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 18a4.5 4.5 0 01-.6-8.96A6 6 0 0118 10.5 3.75 3.75 0 0117.25 18z" /><path d="M10 13h4" /></svg>
      </span>
      <span>cloud.<span className={light ? "text-sky-300" : "text-brand"}>digitnes</span>.com</span>
    </span>
  );
}

export { fmtBytes, fmtDate, timeAgo } from "@/lib/format";
