"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { api, useToast } from "./ui";

export default function DeleteCourse({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function del() {
    if (!confirm(`Delete “${title}”?\n\nThis removes all its files and every QR/access link. It can't be undone.`)) return;
    setBusy(true);
    try { await api(`/api/admin/courses/${id}`, "DELETE"); toast("Course deleted"); router.refresh(); }
    catch (e) { toast((e as Error).message); setBusy(false); }
  }
  return (
    <button onClick={del} disabled={busy} aria-label={`Delete ${title}`} title="Delete course" className="grid h-9 w-9 place-items-center rounded-lg text-ink-2 transition hover:bg-[#fde8e6] hover:text-[#d9362b] disabled:opacity-50">
      {busy ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={17} />}
    </button>
  );
}
