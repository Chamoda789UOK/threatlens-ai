"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { getSaved, saveRecord, unsaveRecord } from "@/services/api";

export default function SaveButton({ id }: { id: string }) {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getSaved()
      .then((items) => {
        if (active) setSaved(items.some((item) => item.external_id === id));
      })
      .catch(() => {
        if (active) setSaved(null);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function toggle() {
    if (busy || saved === null) return;
    setBusy(true);
    try {
      if (saved) await unsaveRecord(id);
      else await saveRecord(id, "");
      setSaved(!saved);
    } finally {
      setBusy(false);
    }
  }

  if (saved === null) return null;

  return (
    <button
      onClick={toggle}
      disabled={busy}
      className="flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-dim transition hover:border-electric/50 hover:text-fg disabled:opacity-60"
    >
      {saved ? <BookmarkCheck size={14} className="text-cyan-glow" /> : <Bookmark size={14} />}
      {saved ? "Saved" : "Save"}
    </button>
  );
}