"use client";

import { Activity, Bug, Crosshair, Database, Layers, Link2, Skull, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Panel from "@/components/panel";
import StatCard from "@/components/stat-card";
import { getOverview, type Overview } from "@/services/api";

const kindLabels: Record<string, string> = {
  technique: "Techniques",
  malware: "Malware",
  vulnerability: "Vulnerabilities",
  tool: "Tools",
  group: "Threat actors",
  campaign: "Campaigns",
  mitigation: "Mitigations",
};

const palette = ["#3b82f6", "#22d3ee", "#8b5cf6", "#f472b6"];

const tooltipProps = {
  cursor: { fill: "rgba(59,130,246,0.08)" },
  contentStyle: {
    background: "#0f1a33",
    border: "1px solid #1e2d4d",
    borderRadius: 12,
    color: "#e6edf9",
  },
  itemStyle: { color: "#e6edf9" },
  labelStyle: { color: "#8fa3c4" },
};

function toRows(source: Record<string, number>, label: (key: string) => string) {
  return Object.entries(source)
    .map(([key, value]) => ({ name: label(key), value }))
    .sort((a, b) => b.value - a.value);
}

function HorizontalBars({ rows, height, color }: { rows: { name: string; value: number }[]; height: number; color: string }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={130}
            tick={{ fill: "#8fa3c4", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip {...tooltipProps} />
          <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function Donut({ rows }: { rows: { name: string; value: number }[] }) {
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} stroke="none">
              {rows.map((row, index) => (
                <Cell key={row.name} fill={palette[index % palette.length]} />
              ))}
            </Pie>
            <Tooltip {...tooltipProps} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {rows.map((row, index) => (
          <li key={row.name} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: palette[index % palette.length] }} />
            <span className="text-dim">{row.name}</span>
            <span className="font-medium">{row.value.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl border border-line bg-ink-900/60" />
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="h-80 rounded-2xl border border-line bg-ink-900/60" />
        <div className="h-80 rounded-2xl border border-line bg-ink-900/60" />
      </div>
    </div>
  );
}

export default function DashboardView() {
  const [data, setData] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await getOverview());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Overview Dashboard</h1>
      <p className="mt-1 text-sm text-dim">Live numbers from your local ThreatLens database.</p>
    </div>
  );

  if (failed) {
    return (
      <div>
        {header}
        <Panel title="Could not load the dashboard" subtitle="The API did not answer. Check that the API server is running.">
          <button
            onClick={load}
            className="rounded-lg bg-electric px-4 py-2 text-sm font-medium transition hover:bg-electric/80"
          >
            Retry
          </button>
        </Panel>
      </div>
    );
  }

  if (!data) {
    return (
      <div>
        {header}
        <Skeleton />
      </div>
    );
  }

  const kinds = toRows(data.by_kind, (key) => kindLabels[key] ?? key);
  const tactics = toRows(data.techniques_by_tactic, (key) => key.replace(/-/g, " "));
  const relations = toRows(data.relationships_by_type, (key) => key.replace(/-/g, " "));
  const kev = [
    { name: "Known ransomware use", value: data.kev_ransomware_known },
    { name: "No evidence recorded", value: data.kev_total - data.kev_ransomware_known },
  ];

  const cards = [
    { label: "Intelligence records", value: data.total_records, hint: "MITRE ATT&CK + CISA KEV", icon: Database },
    {
      label: "Indexed chunks",
      value: data.indexed_chunks ?? 0,
      hint: data.indexed_chunks === null ? "Vector database unavailable" : "Searchable text pieces in Qdrant",
      icon: Layers,
    },
    { label: "Known exploited vulnerabilities", value: data.kev_total, hint: "CISA KEV catalogue", icon: Bug },
    { label: "Threat actors", value: data.by_kind.group ?? 0, hint: "MITRE ATT&CK groups", icon: Users },
    {
      label: "Malware families",
      value: data.by_kind.malware ?? 0,
      hint: `Plus ${data.by_kind.tool ?? 0} tools`,
      icon: Skull,
    },
    { label: "ATT&CK techniques", value: data.by_kind.technique ?? 0, hint: "Including sub-techniques", icon: Crosshair },
    { label: "Documented relationships", value: data.relationships_total, hint: "Source-backed links", icon: Link2 },
    { label: "KEV with ransomware use", value: data.kev_ransomware_known, hint: "Marked Known by CISA", icon: Activity },
  ];

  return (
    <div>
      {header}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card, index) => (
          <StatCard key={card.label} index={index} {...card} />
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Records by type" subtitle="Everything stored in the database">
          <HorizontalBars rows={kinds} height={280} color="#3b82f6" />
        </Panel>
        <Panel title="CISA KEV: ransomware use" subtitle="Unknown means no evidence recorded, not proof of no use">
          <Donut rows={kev} />
        </Panel>
        <Panel
          title="Techniques by tactic"
          subtitle="A technique can belong to more than one tactic"
          className="lg:col-span-2"
        >
          <HorizontalBars rows={tactics} height={440} color="#22d3ee" />
        </Panel>
        <Panel title="Relationship types" subtitle="Documented links from MITRE ATT&CK">
          <Donut rows={relations} />
        </Panel>
      </div>

      <p className="mt-6 text-xs text-dim">{data.note}</p>
    </div>
  );
}