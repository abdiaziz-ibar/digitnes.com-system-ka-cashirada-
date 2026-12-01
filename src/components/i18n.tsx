"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Languages } from "lucide-react";
import { translate, type Lang } from "@/lib/i18n-dict";

const KEY = "cdn-lang";
const ATTRS = ["placeholder", "aria-label", "title", "alt"] as const;
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "CODE", "PRE", "CANVAS", "NOSCRIPT"]);

export const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ar", label: "العربية" },
  { id: "so", label: "Soomaali" },
];

export function currentLang(): Lang {
  try { const v = localStorage.getItem(KEY); if (v === "ar" || v === "so" || v === "en") return v; } catch { /* storage unavailable */ }
  return "en";
}

function applyDocLang(lang: Lang) {
  const el = document.documentElement;
  el.lang = lang;
  el.dir = lang === "ar" ? "rtl" : "ltr";
}

export function setLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang); } catch { /* storage unavailable */ }
  applyDocLang(lang);
  window.dispatchEvent(new CustomEvent("cdn-lang", { detail: lang }));
}

/** Translates all visible UI text in place (text nodes + a few attributes) and keeps doing so as React updates the DOM. */
export default function I18nRuntime() {
  const langRef = useRef<Lang>("en");

  useEffect(() => {
    const textState = new WeakMap<Node, { orig: string; shown: string }>();
    const attrState = new WeakMap<Element, Record<string, { orig: string; shown: string }>>();
    let busy = false;

    const skipped = (el: Element | null) => {
      for (let e = el; e; e = e.parentElement) {
        if (SKIP.has(e.tagName) || e.hasAttribute("data-no-i18n") || (e as HTMLElement).isContentEditable) return true;
      }
      return false;
    };

    function doText(n: Text) {
      const lang = langRef.current;
      const st = textState.get(n);
      if (st && n.data === st.shown) {
        const want = translate(st.orig, lang);
        if (want !== st.shown) { n.data = want; st.shown = want; }
        return;
      }
      if (!n.parentElement || skipped(n.parentElement)) return;
      const orig = n.data; // new node, or React rewrote it with fresh English
      const shown = translate(orig, lang);
      textState.set(n, { orig, shown });
      if (shown !== orig) n.data = shown;
    }

    function doAttrs(el: Element) {
      if (skipped(el)) return;
      const lang = langRef.current;
      let rec = attrState.get(el);
      for (const a of ATTRS) {
        const v = el.getAttribute(a);
        if (v == null) continue;
        const st = rec?.[a];
        if (st && v === st.shown) {
          const want = translate(st.orig, lang);
          if (want !== st.shown) { el.setAttribute(a, want); st.shown = want; }
          continue;
        }
        const shown = translate(v, lang);
        rec = rec ?? {};
        rec[a] = { orig: v, shown };
        if (shown !== v) el.setAttribute(a, shown);
      }
      if (rec) attrState.set(el, rec);
    }

    function walk(root: Node) {
      if (root.nodeType === Node.TEXT_NODE) return doText(root as Text);
      if (root.nodeType !== Node.ELEMENT_NODE) return;
      const el = root as Element;
      if (SKIP.has(el.tagName)) return;
      doAttrs(el);
      for (let c = el.firstChild; c; c = c.nextSibling) walk(c);
    }

    const run = (fn: () => void) => { busy = true; try { fn(); } finally { busy = false; } };

    const mo = new MutationObserver((records) => {
      if (busy) return;
      run(() => {
        for (const r of records) {
          if (r.type === "characterData") doText(r.target as Text);
          else if (r.type === "attributes") doAttrs(r.target as Element);
          else r.addedNodes.forEach((n) => walk(n));
        }
      });
    });

    const start = (lang: Lang) => {
      langRef.current = lang;
      mo.disconnect();
      run(() => walk(document.body));
      if (lang !== "en" || document.body) mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
    };

    // confirm()/alert() dialogs
    const origConfirm = window.confirm.bind(window);
    const origAlert = window.alert.bind(window);
    window.confirm = (m?: string) => origConfirm(m ? translate(m, langRef.current) : m);
    window.alert = (m?: string) => origAlert(m ? translate(String(m), langRef.current) : m);

    const initial = currentLang();
    applyDocLang(initial);
    start(initial);
    const onLang = (e: Event) => start((e as CustomEvent<Lang>).detail);
    window.addEventListener("cdn-lang", onLang);
    return () => { window.removeEventListener("cdn-lang", onLang); mo.disconnect(); window.confirm = origConfirm; window.alert = origAlert; };
  }, []);

  return null;
}

export function LangSwitch({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const [lang, setL] = useState<Lang>("en");
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setL(currentLang());
    const on = (e: Event) => setL((e as CustomEvent<Lang>).detail);
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("cdn-lang", on);
    document.addEventListener("mousedown", off);
    return () => { window.removeEventListener("cdn-lang", on); document.removeEventListener("mousedown", off); };
  }, []);

  return (
    <div ref={box} className="relative" data-no-i18n>
      <button onClick={() => { const r = box.current?.getBoundingClientRect(); setUp(!!r && window.innerHeight - r.bottom < 190); setOpen(!open); }} aria-label="Language" title="Language" aria-expanded={open}
        className={`grid h-10 w-10 place-items-center rounded-lg text-ink-2 transition hover:bg-sky-100 ${className}`}>
        <Languages size={18} />
      </button>
      {open && (
        <div className={`absolute end-0 z-50 min-w-[150px] ${up ? "bottom-full mb-1" : "top-full mt-1"} overflow-hidden rounded-xl border border-line bg-white p-1 text-ink shadow-pop`}>
          {LANGS.map((l) => (
            <button key={l.id} onClick={() => { setLang(l.id); setOpen(false); }} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm font-medium hover:bg-sky-100">
              <span>{l.label}</span>{lang === l.id && <Check size={15} className="text-brand" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
