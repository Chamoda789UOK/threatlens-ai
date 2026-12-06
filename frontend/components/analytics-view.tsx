"use client";

import { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Panel from "@/components/panel";
import { getAnalytics, type Analytics } from "@/services/api";

const methods = [
  ["bm25", "Keyword (BM25)", "#8fa3c4"],
  ["dense", "Semantic", "#22d3ee"],
  ["hybrid", "Hybrid (RRF)", "#3b82f6"],
  ["hybrid_rerank", "Hybrid + rerank", "#8b5cf6"],
] as const;

const metrics = [
  ["p5", "Precision@5"],
  ["p10", "Precision@10"],
  ["r5", "Recall@5"],
  ["r10", "Recall@10"],
  ["mrr", "MRR"],
  ["ndcg", "nDCG@10"],
] as const;

const typeNames: Record<string, string> = {
  all: "All questions",
  id: "Exact IDs",
  group_software: "Group to malware and tools",
  vendor_cves: "Vendor to exploited CVEs",
};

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

const tab = (active: boolean) =>
  `rounded-md px-3 py-1.5 text-sm transition ${active ? "bg-electric/20 text-fg" : "text-dim hover:text-fg"}`;

export default function AnalyticsView() {
  const [data, setData] = useState<Analytics | null>(null);
  const [failed, setFailed] = useState(false);
  const [setIndex, setSetIndex] = useState(0);
  const [type, setType] = useState("all");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setData(await getAnalytics());
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const header = (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
      <p className="mt-1 text-sm text-dim">Search activity and retrieval quality, from stored data.</p>
    </div>
  );

  if (failed) {
    return (
      <div className="mx-auto max-w-5xl">
        {header}
        <Panel title="Could not load analytics" subtitle="The API did not answer. Check that the API server is running.">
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
      <div className="mx-auto max-w-5xl animate-pulse">
        {header}
        <div className="h-72 rounded-2xl border border-line bg-ink-900/60" />
        <div className="mt-4 h-96 rounded-2xl border border-line bg-ink-900/60" />
      </div>
    );
  }

  const activity = data.search_activity;
  const set = data.evaluation[Math.min(setIndex, data.evaluation.length - 1)];
  const types = set ? [...new Set(Object.keys(set.results).map((key) => key.split("/")[0]))].filter((t) => t !== "manual") : [];
  const activeType = types.includes(type) ? type : "all";

  const rows = set
    ? metrics.map(([key, label]) => {
        const row: Record<string, string | number> = { metric: label };
        for (const [method] of methods) {
          row[method] = Number((set.results[`${activeType}/${method}`]?.[key] ?? 0).toFixed(3));
        }
        return row;
      })
    : [];

  return (
    <div className="mx-auto max-w-5xl">
      {header}

      <Panel
        title="Search activity"
        subtitle="Only searches made in this local app are counted."
      >
        {activity.total_searches === 0 ? (
          <p className="text-sm text-dim">No searches yet. Use the Search page and come back.</p>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <p className="text-3xl font-semibold">{activity.total_searches.toLocaleString("en-US")}</p>
              <p className="text-xs text-dim">searches in total</p>
              <table className="mt-4 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-dim">
                    <th className="pb-2 font-medium">Method</th>
                    <th className="pb-2 text-right font-medium">Searches</th>
                    <th className="pb-2 text-right font-medium">Avg ms</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.by_method.map((item) => (
                    <tr key={`${item.method}-${item.rerank}`} className="border-t border-line">
                      <td className="py-2">
                        {item.method}
                        {item.rerank ? " + rerank" : ""}
                      </td>
                      <td className="py-2 text-right">{item.searches}</td>
                      <td className="py-2 text-right">{item.avg_latency_ms}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Searches per day</p>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[...activity.by_day].reverse()}>
                    <XAxis dataKey="day" tick={{ fill: "#8fa3c4", fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: "#8fa3c4", fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                    <Tooltip {...tooltipProps} />
                    <Bar dataKey="searches" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mb-2 mt-4 text-sm font-medium">Most repeated queries</p>
              <ul className="flex flex-col gap-1.5 text-sm">
                {activity.top_queries.map((item) => (
                  <li key={item.query} className="flex items-center justify-between gap-3">
                    <span className="truncate text-dim">{item.query}</span>
                    <span className="font-medium">{item.searches}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </Panel>

      <Panel
        className="mt-4"
        title="Retrieval quality"
        subtitle="Same questions, same relevance judgments, four methods. Higher is better."
      >
        {!set ? (
          <p className="text-sm text-dim">No evaluation results found. Run the evaluation scripts first.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex rounded-lg border border-line p-0.5">
                {data.evaluation.map((item, index) => (
                  <button
                    key={item.name}
                    onClick={() => {
                      setSetIndex(index);
                      setType("all");
                    }}
                    className={tab(index === setIndex)}
                  >
                    {index === 0 ? "Data-derived" : "Hand-judged"} ({item.query_count})
                  </button>
                ))}
              </div>
              {types.length > 1 && (
                <div className="flex flex-wrap rounded-lg border border-line p-0.5">
                  {types.map((item) => (
                    <button key={item} onClick={() => setType(item)} className={tab(item === activeType)}>
                      {typeNames[item] ?? item}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-dim">{set.name}</p>

            <div className="mt-4 h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ left: -10 }}>
                  <CartesianGrid stroke="#1e2d4d" vertical={false} />
                  <XAxis dataKey="metric" tick={{ fill: "#8fa3c4", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 1]} tick={{ fill: "#8fa3c4", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip {...tooltipProps} />
                  <Legend wrapperStyle={{ fontSize: 12, color: "#8fa3c4" }} />
                  {methods.map(([key, label, color]) => (
                    <Bar key={key} dataKey={key} name={label} fill={color} radius={[4, 4, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>

            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-dim">
                  <th className="pb-2 font-medium">Method</th>
                  <th className="pb-2 text-right font-medium">Average time per search</th>
                </tr>
              </thead>
              <tbody>
                {methods.map(([key, label]) => (
                  <tr key={key} className="border-t border-line">
                    <td className="py-2">{label}</td>
                    <td className="py-2 text-right">
                      {Math.round(set.results[`${activeType}/${key}`]?.ms ?? 0).toLocaleString("en-US")} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="mt-4 list-disc pl-5 text-xs leading-relaxed text-dim">
              <li>These are small test sets for this project, not general benchmarks. Differences under about 0.05 are not meaningful.</li>
              <li>Hybrid + rerank includes an exact-ID rule, so its score on exact-ID questions is not the model alone.</li>
              <li>For the hand-judged set, relevant results were chosen only from what these methods returned, so recall is optimistic.</li>
            </ul>
          </>
        )}
      </Panel>

      <p className="mt-4 text-xs text-dim">{data.note}</p>
    </div>
  );
}