"use client";

import { useEffect, useState } from "react";
import { getHealth, type Health } from "@/services/api";

function describe(health: Health | null, failed: boolean) {
  if (failed) return { label: "API offline", dot: "bg-red-500" };
  if (!health) return { label: "Checking…", dot: "bg-slate-500" };
  const ok = health.api === "ok" && health.postgres === "ok" && health.qdrant === "ok";
  return ok
    ? { label: "All systems online", dot: "bg-emerald-400" }
    : { label: "Degraded", dot: "bg-amber-400" };
}

export default function SystemStatus() {
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function check() {
      try {
        const data = await getHealth();
        if (active) {
          setHealth(data);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      }
    }

    check();
    const timer = setInterval(check, 30000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const { label, dot } = describe(health, failed);

  return (
    <div className="hidden items-center gap-2 rounded-full border border-line bg-ink-900/70 px-3 py-1.5 text-xs text-dim md:flex">
      <span className={`h-2 w-2 animate-pulse rounded-full ${dot}`} />
      {label}
    </div>
  );
}