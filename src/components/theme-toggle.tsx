"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { LangSwitch } from "./i18n";

export default function ThemeToggle({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.dataset.theme === "dark"); }, []);

  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("cdn-theme", next); } catch { /* storage unavailable */ }
    setDark(!dark);
  }
  return (
    <>
    <LangSwitch className={className} />
    <button onClick={toggle} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}
      className={`grid h-10 w-10 place-items-center rounded-lg text-ink-2 transition hover:bg-sky-100 ${className}`}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
    </>
  );
}
