"use client";

import type { LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import CountUp from "@/components/count-up";

type Props = {
  label: string;
  value: number;
  hint: string;
  icon: LucideIcon;
  index: number;
};

export default function StatCard({ label, value, hint, icon: Icon, index }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.05 }}
      className="glass rounded-2xl border border-line p-5 transition hover:border-electric/40"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm text-dim">{label}</p>
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-electric/10 text-cyan-glow">
          <Icon size={18} />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight">
        <CountUp value={value} />
      </p>
      <p className="mt-1 text-xs text-dim">{hint}</p>
    </motion.div>
  );
}