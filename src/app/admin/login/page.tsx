import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { Logo } from "@/components/ui";
import ThemeToggle from "@/components/theme-toggle";
import LoginForm from "./login-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Administrator sign in" };

export default async function Login() {
  if (await getAdmin()) redirect("/admin");
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-navy to-navy-3 p-5">
      <div className="fixed end-3 top-3 z-40 flex gap-1"><ThemeToggle className="!bg-white/10 !text-white hover:!bg-white/20" /></div>
      <div className="pop w-full max-w-md rounded-3xl bg-white p-8 shadow-pop sm:p-10">
        <Logo />
        <h1 className="mt-7 text-2xl font-extrabold text-navy">Administrator sign in</h1>
        <p className="mb-6 mt-1 text-ink-2">Manage courses, uploads and student access.</p>
        <LoginForm />
      </div>
    </div>
  );
}
