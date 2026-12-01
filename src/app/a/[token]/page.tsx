import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getStudentSessions, grantUsable } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { headers } from "next/headers";
import { Logo } from "@/components/ui";
import { BookOpen, FileText, Lock, ShieldAlert } from "lucide-react";
import ThemeToggle from "@/components/theme-toggle";
import UnlockForm from "./unlock-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Unlock your course" };

export default async function Gate({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const grant = await db.accessGrant.findUnique({ where: { token }, include: { course: { include: { _count: { select: { files: true } } } } } });

  const sessions = await getStudentSessions();
  if (grant && sessions.some((s) => s.grantId === grant.id) && grantUsable(grant) === "ok") redirect(`/learn/${token}`);

  if (grant) {
    const h = await headers();
    const req = new Request("http://x", { headers: h });
    await logActivity("QR_SCANNED", { req, grantId: grant.id, courseId: grant.courseId });
  }

  const state = grant ? grantUsable(grant) : "missing";
  const course = grant?.course;

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="fixed end-3 top-3 z-40 flex gap-1"><ThemeToggle className="!bg-white/10 !text-white hover:!bg-white/20 lg:!bg-sky-100 lg:!text-ink-2" /></div>
      <div className="relative flex flex-col overflow-hidden bg-gradient-to-br from-navy to-navy-3 p-8 text-white lg:p-14">
        <div className="pointer-events-none absolute -bottom-44 -right-44 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(56,189,248,.32),transparent_65%)]" />
        <Logo light />
        <div className="relative my-auto max-w-md py-10">
          {course && state !== "missing" ? (
            <>
              <span className="mb-4 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-200">{course.category}</span>
              <h1 className="text-[clamp(28px,4vw,40px)] font-extrabold leading-tight tracking-tight">{course.title}</h1>
              {course.description && <p className="mt-3 text-[#b7c6e8]">{course.description}</p>}
              <div className="mt-7 flex flex-wrap gap-5 text-sm text-[#d4e3ff]">
                <span className="flex items-center gap-2"><FileText size={16} /> {course._count.files} lessons</span>
                <span className="flex items-center gap-2"><BookOpen size={16} /> Read online</span>
                <span className="flex items-center gap-2"><Lock size={16} /> Private access</span>
              </div>
            </>
          ) : (
            <h1 className="text-3xl font-extrabold">Course access</h1>
          )}
        </div>
      </div>
      <div className="grid place-items-center bg-white p-6">
        <div className="w-full max-w-sm">
          {state === "ok" && grant ? (
            <>
              <span className="mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-sky-100 text-brand"><Lock size={28} /></span>
              <h2 className="text-2xl font-extrabold text-navy">Welcome, {grant.holderName.split(" ")[0]}</h2>
              <p className="mb-6 mt-1.5 text-ink-2">Enter the password you were given to open this course.</p>
              <UnlockForm token={token} />
            </>
          ) : (
            <>
              <span className="mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-[#fde8e6] text-[#d9362b]"><ShieldAlert size={28} /></span>
              <h2 className="text-2xl font-extrabold text-navy">
                {state === "expired" ? "This access has expired" : state === "missing" ? "This link isn't valid" : state === "unpublished" ? "This course isn't open yet" : "Access isn't available"}
              </h2>
              <p className="mt-2 text-ink-2">
                {state === "expired" ? "Your access window has ended. Ask your instructor for a new QR code." : state === "missing" ? "Check that you scanned the right QR code, or ask your instructor for a new one." : state === "unpublished" ? "Your instructor hasn't published this course yet. Please try again later." : "Your instructor has turned this access off for now. Contact them for help."}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
