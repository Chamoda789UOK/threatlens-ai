"use client";

import { Bell, Menu, Search, User } from "lucide-react";
import Link from "next/link";
import SystemStatus from "@/components/system-status";

export default function Topbar({ onMenu }: { onMenu: () => void }) {
  return (
    <header className="glass sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line px-4 md:px-8">
      <button
        onClick={onMenu}
        aria-label="Open menu"
        className="rounded-lg p-2 text-dim hover:bg-white/5 md:hidden"
      >
        <Menu size={20} />
      </button>
      <span className="font-semibold md:hidden">
        ThreatLens <span className="text-cyan-glow">AI</span>
      </span>
      <Link
        href="/search"
        className="hidden h-10 max-w-xl flex-1 items-center gap-2 rounded-xl border border-line bg-ink-900/70 px-3 text-sm text-dim transition hover:border-electric/50 sm:flex"
      >
        <Search size={16} />
        <span className="truncate">Search threat intelligence…</span>
      </Link>
      <div className="ml-auto flex items-center gap-3">
        <SystemStatus />
        <Link href="/search" aria-label="Search" className="rounded-lg p-2 text-dim hover:bg-white/5 sm:hidden">
          <Search size={18} />
        </Link>
        <button aria-label="Notifications" className="rounded-lg p-2 text-dim hover:bg-white/5">
          <Bell size={18} />
        </button>
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-electric to-violet-glow">
          <User size={17} />
        </div>
      </div>
    </header>
  );
}