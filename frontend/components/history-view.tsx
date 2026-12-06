"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Panel from "@/components/panel";
import { kindLabels } from "@/lib/shared";
import { getHistory, getSaved, unsaveRecord, type HistoryItem, type SavedItem } from "@/services/api";

const tab = (active: boolean) =>
  `rounded-md px-3 py-1.5 text-sm transition ${active ? "bg-electric/20 text-fg" : "text-dim hover:text-fg"}`;

function searchLink(item: HistoryItem) {
  const params = new URLSearchParams({ q: item.query, method: item.method });
  if (item.rerank) params.set("rerank", "1");
  return "/search?" + params.toString();
}

export default function HistoryView() {
  const [view, setView] = useState<"history" | "saved">("history");
  const [history, setHistory] = useState<HistoryItem[] | null>(null);
  const [saved, setSaved] = useState<SavedItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [h, s] = await Promise.all([getHistory(30), getSaved()]);
      setHistory(h);
      setSaved(s);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(id: string) {
    setNotice("");
    try {
      await unsaveRecord(id);
      setSaved((items) => (items ?? []).filter((item) => item.external_id !== id));
    } catch {
      setNotice("Could not remove that record. Try again.");
    }
  }

  const header = (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight">Search History and Saved Records</h1>
      <p className="mt-1 text-sm text-dim">Stored in your local database.</p>
    </div>
  );

  if (failed) {
    return (
      <div className="mx-auto max-w-4xl">
        {header}
        <Panel title="Could not load this page" subtitle="The API did not answer. Check that the API server is running.">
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

  if (!history || !saved) {
    return (
      <div className="mx-auto max-w-4xl animate-pulse">
        {header}
        <div className="h-64 rounded-2xl border border-line bg-ink-900/60" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      {header}
      <div className="flex w-fit rounded-lg border border-line p-0.5">
        <button onClick={() => setView("history")} className={tab(view === "history")}>
          Recent searches ({history.length})
        </button>
        <button onClick={() => setView("saved")} className={tab(view === "saved")}>
          Saved records ({saved.length})
        </button>
      </div>

      {notice && <p className="mt-3 text-sm text-red-300">{notice}</p>}

      <div className="mt-4">
        {view === "history" &&
          (history.length === 0 ? (
            <Panel title="No searches yet" subtitle="Use the Search page. Your searches will appear here.">
              <span />
            </Panel>
          ) : (
            <ul className="flex flex-col gap-3">
              {history.map((item) => (
                <li key={item.id}>
                  <Link
                    href={searchLink(item)}
                    className="glass block rounded-2xl border border-line p-4 transition hover:border-electric/40"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{item.query}</span>
                      <span className="rounded-md bg-electric/15 px-2 py-0.5 text-xs text-electric">{item.method}</span>
                      {item.rerank && (
                        <span className="rounded-md bg-violet-glow/15 px-2 py-0.5 text-xs text-violet-glow">rerank</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-dim">
                      {item.result_count} results · {item.latency_ms} ms · {new Date(item.created_at).toLocaleString()}
                      {Object.keys(item.filters).length > 0 &&
                        " · filters: " +
                          Object.entries(item.filters)
                            .map(([key, value]) => `${key}=${value}`)
                            .join(", ")}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          ))}

        {view === "saved" &&
          (saved.length === 0 ? (
            <Panel title="Nothing saved yet" subtitle="Open a record and click Save.">
              <span />
            </Panel>
          ) : (
            <ul className="flex flex-col gap-3">
              {saved.map((item) => (
                <li key={item.external_id} className="glass rounded-2xl border border-line p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={"/threats/" + encodeURIComponent(item.external_id ?? "")}
                      className="font-medium hover:text-cyan-glow"
                    >
                      {item.name}
                    </Link>
                    <span className="rounded-md bg-electric/15 px-2 py-0.5 text-xs text-electric">
                      {kindLabels[item.kind] ?? item.kind}
                    </span>
                    <span className="font-mono text-xs text-cyan-glow">{item.external_id}</span>
                    <button
                      onClick={() => remove(item.external_id ?? "")}
                      aria-label={`Remove ${item.name}`}
                      className="ml-auto rounded-lg p-1.5 text-dim transition hover:bg-white/5 hover:text-red-300"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  {item.note && <p className="mt-2 text-sm text-dim">{item.note}</p>}
                  <p className="mt-1.5 text-xs text-dim">Saved {new Date(item.saved_at).toLocaleString()}</p>
                </li>
              ))}
            </ul>
          ))}
      </div>
    </div>
  );
}