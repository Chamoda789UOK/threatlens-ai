"use client";

import {
  Activity,
  Bug,
  Compass,
  Crosshair,
  Flag,
  History,
  LayoutDashboard,
  Network,
  Search,
  Settings,
  ShieldCheck,
  Skull,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    title: "Explore",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/search", label: "Threat Search", icon: Search },
      { href: "/threats", label: "Threat Explorer", icon: Compass },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { href: "/vulnerabilities", label: "Vulnerabilities", icon: Bug },
      { href: "/malware", label: "Malware", icon: Skull },
      { href: "/actors", label: "Threat Actors", icon: Users },
      { href: "/techniques", label: "Attack Techniques", icon: Crosshair },
      { href: "/campaigns", label: "Campaigns", icon: Flag },
    ],
  },
  {
    title: "Insights",
    items: [
      { href: "/knowledge-graph", label: "Knowledge Graph", icon: Network },
      { href: "/analytics", label: "Analytics", icon: Activity },
      { href: "/history", label: "Search History", icon: History },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export default function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/60 md:hidden" onClick={onClose} />}
      <aside
        className={`glass fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto border-r border-line p-4 transition-transform duration-200 md:sticky md:top-0 md:h-screen md:shrink-0 md:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-6 flex items-center justify-between">
          <Link href="/dashboard" onClick={onClose} className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-electric to-violet-glow shadow-lg shadow-electric/30">
              <ShieldCheck size={20} />
            </span>
            <span className="text-lg font-semibold tracking-tight">
              ThreatLens <span className="text-cyan-glow">AI</span>
            </span>
          </Link>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="rounded-lg p-1.5 text-dim hover:bg-white/5 md:hidden"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="flex flex-col gap-6">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-dim">
                {group.title}
              </p>
              <ul className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                          active ? "text-fg" : "text-dim hover:bg-white/5 hover:text-fg"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="nav-active"
                            className="absolute inset-0 rounded-lg bg-electric/15 ring-1 ring-electric/30"
                          />
                        )}
                        <Icon size={17} className={`relative ${active ? "text-cyan-glow" : ""}`} />
                        <span className="relative">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <p className="mt-auto px-2 pt-6 text-xs text-dim">
          Data from MITRE ATT&CK and CISA KEV. Running locally.
        </p>
      </aside>
    </>
  );
}