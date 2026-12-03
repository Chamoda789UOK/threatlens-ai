"use client";

import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import Panel from "@/components/panel";
import { kindLabels, kindOptions } from "@/lib/shared";
import { getOverview, listRecords, type RecordList } from "@/services/api";

const pageSize = 20;

const field =
  "h-10 rounded-lg border border-line bg-ink-900/70 px-3 text-sm text-fg outline-none focus:border-electric/60";

type Props = { title: string; subtitle: string; fixedKind?: string };

export default function RecordBrowser({ title, subtitle, fixedKind }: Props) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState("");
  const [source, setSource] = useState("");
  const [tactic, setTactic] = useState("");
  const [tactics, setTactics] = useState<string[]>([]);
  const [data, setData] = useState<RecordList | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      const clean = text.trim();
      setQ(clean.length >= 2 ? clean : "");
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    if (fixedKind !== "technique") return;
    getOverview()
      .then((overview) => setTactics(Object.keys(overview.techniques_by_tactic).sort()))
      .catch(() => setTactics([]));
  }, [fixedKind]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    listRecords({
      kind: fixedKind ?? kind,
      source: fixedKind ? undefined : source,
      tactic,
      q,
      page,
      page_size: pageSize,
    })
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fixedKind, kind, source, tactic, q, page, reload]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-1 text-sm text-dim">{subtitle}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={100}
            placeholder="Filter by name or ID…"
            className={`${field} w-full pl-9`}
          />
        </div>

        {!fixedKind && (
          <>
            <select
              value={kind}
              onChange={(event) => {
                setKind(event.target.value);
                setPage(1);
              }}
              className={field}
              aria-label="Record type"
            >
              <option value="">All types</option>
              {kindOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={source}
              onChange={(event) => {
                setSource(event.target.value);
                setPage(1);
              }}
              className={field}
              aria-label="Source"
            >
              <option value="">All sources</option>
              <option value="mitre">MITRE ATT&CK</option>
              <option value="cisa_kev">CISA KEV</option>
            </select>
          </>
        )}

        {fixedKind === "technique" && (
          <select
            value={tactic}
            onChange={(event) => {
              setTactic(event.target.value);
              setPage(1);
            }}
            className={field}
            aria-label="Tactic"
          >
            <option value="">All tactics</option>
            {tactics.map((name) => (
              <option key={name} value={name}>
                {name.replace(/-/g, " ")}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="mt-6">
        {failed && (
          <Panel title="Could not load records" subtitle="The API did not answer. Check that the API server is running.">
            <button
              onClick={() => setReload((n) => n + 1)}
              className="rounded-lg bg-electric px-4 py-2 text-sm font-medium transition hover:bg-electric/80"
            >
              Retry
            </button>
          </Panel>
        )}

        {!failed && !data && loading && (
          <div className="flex animate-pulse flex-col gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl border border-line bg-ink-900/60" />
            ))}
          </div>
        )}

        {!failed && data && (
          <div className={loading ? "opacity-60 transition" : "transition"}>
            <p className="mb-3 text-sm text-dim">{data.total.toLocaleString("en-US")} records</p>

            {data.items.length === 0 ? (
              <Panel title="No records found" subtitle="Try different words, or remove a filter.">
                <span />
              </Panel>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.items.map((item, index) => (
                  <li key={`${item.external_id}-${index}`}>
                    <Link
                      href={"/threats/" + encodeURIComponent(item.external_id ?? "")}
                      className="glass block rounded-2xl border border-line p-4 transition hover:border-electric/40"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium">{item.name}</h3>
                        <span className="rounded-md bg-electric/15 px-2 py-0.5 text-xs text-electric">
                          {kindLabels[item.kind] ?? item.kind}
                        </span>
                        <span className="font-mono text-xs text-cyan-glow">{item.external_id}</span>
                        <span className="ml-auto text-xs text-dim">
                          {item.source === "mitre" ? "MITRE ATT&CK" : "CISA KEV"}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-dim">
                        {item.description.length >= 300 ? item.description + "…" : item.description}
                      </p>
                      {item.tactics.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {item.tactics.map((name) => (
                            <span key={name} className="rounded-full border border-line px-2 py-0.5 text-xs text-dim">
                              {name.replace(/-/g, " ")}
                            </span>
                          ))}
                        </div>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {data.total > 0 && (
              <div className="mt-6 flex items-center justify-between">
                <button
                  onClick={() => setPage((n) => Math.max(1, n - 1))}
                  disabled={page <= 1 || loading}
                  className="flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-sm transition hover:border-electric/50 disabled:opacity-40"
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <span className="text-sm text-dim">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage((n) => Math.min(totalPages, n + 1))}
                  disabled={page >= totalPages || loading}
                  className="flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-sm transition hover:border-electric/50 disabled:opacity-40"
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}