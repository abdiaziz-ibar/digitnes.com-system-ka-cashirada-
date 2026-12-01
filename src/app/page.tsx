import Link from "next/link";
import { QrCode, Lock, BookOpen, ShieldCheck, Smartphone, Eye, Layers, FileCheck2, Clock3 } from "lucide-react";
import { Logo } from "@/components/ui";
import ThemeToggle from "@/components/theme-toggle";

const steps = [
  { i: QrCode, t: "Scan your QR code", d: "Your instructor sends you a personal QR code. Scan it with your phone camera." },
  { i: Lock, t: "Enter your password", d: "Type the password you were given. Your QR code never contains it." },
  { i: Layers, t: "Open your course", d: "Your folders and lessons appear instantly, organised just like the original." },
  { i: BookOpen, t: "Read in your browser", d: "PDFs, slides, images and notes open right here. We remember where you stopped." },
];
const feats = [
  { i: ShieldCheck, t: "Private by design", d: "Materials are stored privately and served only to signed-in readers." },
  { i: Eye, t: "Protected reading", d: "No download links, student watermarks and activity monitoring." },
  { i: Smartphone, t: "Any device", d: "A clean reading experience on phones, tablets and computers." },
  { i: FileCheck2, t: "Many formats", d: "PDF, PowerPoint, Word, images and text files." },
  { i: Clock3, t: "Pick up where you left off", d: "Your last reading position is saved automatically." },
  { i: Lock, t: "Secure sessions", d: "Rate-limited sign-in and automatic session expiry." },
];

export default function Landing() {
  return (
    <div className="bg-white">
      <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-8 px-5">
          <Logo />
          <nav className="ml-3 hidden gap-7 text-sm font-medium text-ink-2 md:flex">
            <a href="#how" className="hover:text-brand">How it works</a>
            <a href="#features" className="hover:text-brand">Features</a>
            <a href="#qr" className="hover:text-brand">QR access</a>
          </nav>
          <div className="flex-1" />
          <ThemeToggle />
          <Link href="/admin" className="btn btn-ghost hidden sm:inline-flex">Admin sign in</Link>
          <Link href="/learn" className="btn btn-primary">Student access</Link>
        </div>
      </header>

      <section className="overflow-hidden bg-[radial-gradient(900px_450px_at_85%_-10%,#cfe3ff,transparent_60%),radial-gradient(600px_400px_at_-10%_20%,#e6f2ff,transparent_60%)]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 md:grid-cols-[1.1fr_1fr] md:pb-24 md:pt-20">
          <div className="rise">
            <span className="mb-5 inline-flex items-center gap-2 rounded-full bg-sky-100 px-3.5 py-1.5 text-[13px] font-semibold text-brand"><ShieldCheck size={14} /> Secure digital learning</span>
            <h1 className="text-[clamp(36px,5vw,58px)] font-extrabold leading-[1.05] tracking-[-0.035em] text-navy">
              Scan. Unlock.<br /><span className="bg-gradient-to-r from-brand to-sky-400 bg-clip-text text-transparent">Read in your browser.</span>
            </h1>
            <p className="mb-8 mt-5 max-w-lg text-lg text-ink-2">Open your course with a personal QR code and password. Study every lesson online — no downloads, no sign-up.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/learn" className="btn btn-primary btn-lg">Student access</Link>
              <a href="#qr" className="btn btn-ghost btn-lg"><QrCode size={18} /> How to use my QR</a>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-md md:max-w-none">
            <div className="rounded-[22px] border border-line bg-white p-5 shadow-pop">
              <div className="mb-4 flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-[#cfd8e8]" /><span className="h-2.5 w-2.5 rounded-full bg-[#cfd8e8]" /><span className="h-2.5 w-2.5 rounded-full bg-[#cfd8e8]" /></div>
              <div className="grid grid-cols-[110px_1fr] gap-4">
                <div className="space-y-2.5 rounded-xl bg-sky-50 p-3">{[70, 90, 60, 80, 50].map((w, i) => <div key={i} className={`h-2 rounded ${i === 2 ? "bg-brand" : "bg-sky-200"}`} style={{ width: `${w}%` }} />)}</div>
                <div className="space-y-2.5 rounded-xl bg-[#eef3fb] p-4"><div className="h-3 w-2/3 rounded bg-navy" />{[100, 95, 100, 80, 90, 60].map((w, i) => <div key={i} className="h-2 rounded bg-white" style={{ width: `${w}%` }} />)}</div>
              </div>
            </div>
            <div className="absolute -bottom-6 -right-2 w-36 animate-[pop_0.6s_both] rounded-3xl bg-navy p-3 text-white shadow-pop">
              <div className="rounded-2xl bg-white p-3 text-center text-ink"><QrCode className="mx-auto text-navy" size={72} strokeWidth={1.4} /><div className="mt-1 text-[10px] text-ink-3">Scan to open</div></div>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center text-[clamp(28px,3.4vw,40px)] font-extrabold tracking-tight text-navy">From QR code to lesson in seconds</h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-lg text-ink-2">Four simple steps. No account to create.</p>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.t} className="card relative p-6">
              <span className="absolute right-5 top-3 text-5xl font-extrabold text-sky-100">{i + 1}</span>
              <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-sky-100 text-brand"><s.i size={20} /></span>
              <h3 className="mb-1.5 font-bold">{s.t}</h3><p className="text-sm text-ink-2">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="qr" className="relative overflow-hidden bg-navy text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 py-20 md:grid-cols-2">
          <div>
            <h2 className="text-[clamp(28px,3.4vw,40px)] font-extrabold tracking-tight">Using your QR code</h2>
            <p className="mt-3 text-lg text-[#b7c6e8]">Your instructor sent you a QR code and a password. Here is what to do.</p>
            <ol className="mt-8 space-y-5">
              {["Open your phone camera and point it at the QR code.", "Tap the link that appears — it opens cloud.digitnes.com.", "Enter the password you received and tap Unlock course.", "Choose a lesson and start reading."].map((t, i) => (
                <li key={t} className="flex items-start gap-3.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/10 text-sm font-bold text-sky-300">{i + 1}</span><span className="pt-1 text-[#d4e3ff]">{t}</span></li>
              ))}
            </ol>
          </div>
          <div className="mx-auto w-full max-w-sm rounded-3xl bg-white p-7 text-center text-ink shadow-pop">
            <QrCode className="mx-auto text-navy" size={170} strokeWidth={1.2} />
            <p className="mt-3 font-bold">Your personal QR code</p>
            <p className="text-sm text-ink-3">Each code is unique to you. Don&apos;t share it.</p>
            <Link href="/learn" className="btn btn-primary mt-5 w-full">Go to my courses</Link>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 py-20">
        <h2 className="text-center text-[clamp(28px,3.4vw,40px)] font-extrabold tracking-tight text-navy">Built for focused, secure study</h2>
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {feats.map((f) => (
            <div key={f.t} className="card p-6 transition hover:-translate-y-1 hover:shadow-pop">
              <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl border border-sky-200 bg-sky-50 text-brand"><f.i size={20} /></span>
              <h3 className="mb-1.5 font-bold">{f.t}</h3><p className="text-sm text-ink-2">{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-line py-7 text-sm text-ink-2">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5"><Logo size={28} /><span>© {new Date().getFullYear()} cloud.digitnes.com</span></div>
      </footer>
    </div>
  );
}
