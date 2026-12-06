"use client";

import { ExternalLink, Loader2, Search, ShieldAlert, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import Panel from "@/components/panel";
import { search, type SearchBody, type SearchResponse, type SearchResult } from "@/services/api";

const methods = [
  { value: "hybrid", label: "Hybrid", hint: "Meaning + keywords" },
  { value: "semantic", label: "Semantic", hint: "Meaning only" },
  { value: "keyword", label: "Keyword", hint: "Exact words (BM25)" },
] as const;

const kinds = [
  ["technique", "Techniques"],
  ["malware", "Malware"],
  ["tool", "Tools"],
  ["group", "Threat actors"],
  ["campaign", "Campaigns"],
  ["mitigation", "Mitigations"],
  ["vulnerability", "Vulnerabilities"],
] as const;

const examples = [
  "ransomware targeting hospitals using phishing",
  "malware associated with credential theft",
  "techniques used for lateral movement",
  "known exploited vulnerabilities in VPN and firewall products",
  "T1566",
  "CVE-2021-44228",
];

const scoreLabels: Record<string, string> = {
  bm25: "BM25 score",
  cosine: "Cosine similarity",
  rrf: "Fusion score",
  cross_encoder: "Relevance score",
};

const laneLabels: Record<string, string> = { bm25: "Keyword", dense: "Meaning" };

const field =
  "h-10 rounded-lg border border-line bg-ink-900/70 px-3 text-sm text-fg outline-none focus:border-electric/60";

function safeUrl(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function shortText(result: SearchResult) {
  const prefix = result.name + ". ";
  const text = result.description.startsWith(prefix)
    ? result.description.slice(prefix.length)
    : result.description;
  return text.length > 260 ? text.slice(0, 260).trimEnd() + "…" : text;
}

function ResultCard({ result, index }: { result: SearchResult; index: number }) {
  const link = safeUrl(result.url);
  const kindName = kinds.find(([value]) => value === result.kind)?.[1] ?? result.kind;

  return (
    <motion.li
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index, 10) * 0.04 }}
      className="glass rounded-2xl border border-line p-5 transition hover:border-electric/40"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium">{result.name}</h3>
            <span className="rounded-md bg-electric/15 px-2 py-0.5 text-xs text-electric">{kindName}</span>
            <span className="font-mono text-xs text-cyan-glow">{result.external_id}</span>
          </div>
          <p className="mt-1 text-xs text-dim">
            {result.source === "mitre" ? "MITRE ATT&CK" : "CISA KEV"}
          </p>
        </div>
        <p
          className="text-right"
          title={result.score_type === "cross_encoder" ? "Not a probability. Only the order matters." : undefined}
        >
          <span className="block text-lg font-semibold">{result.score.toFixed(3)}</span>
          <span className="text-xs text-dim">{scoreLabels[result.score_type] ?? "Score"}</span>
        </p>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-dim">{shortText(result)}</p>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {result.found_by.map((lane) => (
          <span key={lane} className="rounded-full border border-violet-glow/40 px-2 py-0.5 text-violet-glow">
            Found by: {laneLabels[lane] ?? lane}
          </span>
        ))}
        {result.tactics.map((tactic) => (
          <span key={tactic} className="rounded-full border border-line px-2 py-0.5 text-dim">
            {tactic.replace(/-/g, " ")}
          </span>
        ))}
        {result.ransomware_use === "Known" && (
          <span className="rounded-full border border-red-400/40 px-2 py-0.5 text-red-300">
            Known ransomware use (CISA)
          </span>
        )}
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto flex items-center gap-1 text-cyan-glow hover:underline"
          >
            Source <ExternalLink size={12} />
          </a>
        )}
      </div>
    </motion.li>
  );
}

export default function SearchView() {
  const [query, setQuery] = useState("");
  const [method, setMethod] = useState<SearchBody["method"]>("hybrid");
  const [rerank, setRerank] = useState(false);
  const [topK, setTopK] = useState(10);
  const [source, setSource] = useState("");
  const [kind, setKind] = useState("");
  const [ransomware, setRansomware] = useState("");
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const params = useSearchParams();
  const paramsKey = params.toString();

  useEffect(() => {
    const q = params.get("q");
    if (!q) return;
    const m = params.get("method");
    const chosen: SearchBody["method"] = m === "keyword" || m === "semantic" ? m : "hybrid";
    const useRerank = params.get("rerank") === "1";
    setQuery(q);
    setMethod(chosen);
    setRerank(useRerank);
    run(q, { method: chosen, rerank: useRerank });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramsKey]);

  async function run(text: string, over?: { method?: SearchBody["method"]; rerank?: boolean }) {
    const clean = text.trim();
    if (clean.length < 2) {
      setError("Type at least 2 characters.");
      return;
    }
    const id = ++latest.current;
    setLoading(true);
    setError(null);

    const filters: SearchBody["filters"] = {};
    if (source) filters.source = source;
    if (kind) filters.kind = kind;
    if (source === "cisa_kev" && ransomware) filters.ransomware_use = ransomware;

    try {
      const data = await search({
        query: clean,
        method: over?.method ?? method,
        top_k: topK,
        rerank: over?.rerank ?? rerank,
        filters,
      });
      if (id === latest.current) setResponse(data);
    } catch {
      if (id === latest.current) setError("The search failed. Check that the API server is running.");
    } finally {
      if (id === latest.current) setLoading(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    run(query);
  }

  function pickExample(text: string) {
    setQuery(text);
    run(text);
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight">Threat Intelligence Search</h1>
      <p className="mt-1 text-sm text-dim">
        Ask in plain English, or search an exact ID such as T1566 or CVE-2021-44228.
      </p>

      <form onSubmit={onSubmit} className="mt-6 flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={300}
            placeholder="Find ransomware attacks targeting hospitals that use phishing…"
            className="h-12 w-full rounded-xl border border-line bg-ink-900/70 pl-10 pr-3 text-sm outline-none transition focus:border-electric/60"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="flex h-12 items-center gap-2 rounded-xl bg-electric px-5 text-sm font-medium transition hover:bg-electric/80 disabled:opacity-60"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
          Search
        </button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-lg border border-line p-0.5">
          {methods.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={method === item.value}
              title={item.hint}
              onClick={() => setMethod(item.value)}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                method === item.value ? "bg-electric/20 text-fg" : "text-dim hover:text-fg"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label
          className="flex items-center gap-2 text-sm text-dim"
          title="Slower (about 1 second). Often orders natural questions better."
        >
          <input
            type="checkbox"
            checked={rerank}
            onChange={(event) => setRerank(event.target.checked)}
            className="h-4 w-4 accent-electric"
          />
          <Sparkles size={14} className="text-violet-glow" />
          Rerank
        </label>

        <select value={topK} onChange={(event) => setTopK(Number(event.target.value))} className={field} aria-label="Number of results">
          {[5, 10, 15, 20].map((n) => (
            <option key={n} value={n}>
              {n} results
            </option>
          ))}
        </select>

        <select
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            setRansomware("");
          }}
          className={field}
          aria-label="Source"
        >
          <option value="">All sources</option>
          <option value="mitre">MITRE ATT&CK</option>
          <option value="cisa_kev">CISA KEV</option>
        </select>

        <select value={kind} onChange={(event) => setKind(event.target.value)} className={field} aria-label="Record type">
          <option value="">All types</option>
          {kinds.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        {source === "cisa_kev" && (
          <select value={ransomware} onChange={(event) => setRansomware(event.target.value)} className={field} aria-label="Ransomware use">
            <option value="">Any ransomware use</option>
            <option value="Known">Known</option>
            <option value="Unknown">Unknown</option>
          </select>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {examples.map((text) => (
          <button
            key={text}
            type="button"
            onClick={() => pickExample(text)}
            className="rounded-full border border-line px-3 py-1 text-xs text-dim transition hover:border-electric/50 hover:text-fg"
          >
            {text}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {error && (
          <Panel title="Something went wrong" subtitle={error}>
            <button
              onClick={() => run(query)}
              className="rounded-lg bg-electric px-4 py-2 text-sm font-medium transition hover:bg-electric/80"
            >
              Try again
            </button>
          </Panel>
        )}

        {!error && !response && !loading && (
          <div className="flex flex-col items-center py-16 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-electric/10 text-cyan-glow shadow-lg shadow-electric/20">
              <ShieldAlert size={28} />
            </span>
            <p className="mt-4 font-medium">Search the threat intelligence database</p>
            <p className="mt-1 max-w-md text-sm text-dim">
              Try an example above. Hybrid search combines meaning and exact keywords.
            </p>
          </div>
        )}

        {loading && !response && (
          <div className="flex animate-pulse flex-col gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-36 rounded-2xl border border-line bg-ink-900/60" />
            ))}
          </div>
        )}

        {!error && response && (
          <div className={loading ? "opacity-60 transition" : "transition"}>
            <p className="mb-3 text-sm text-dim">
              {response.total} results in {response.latency_ms} ms · {response.method}
              {response.rerank ? " + rerank" : ""}
              <span className="block text-xs">
                Scores are only comparable within one search. They are not probabilities.
              </span>
            </p>
            {response.total === 0 ? (
              <Panel title="No results" subtitle="Try different words, or remove a filter.">
                <span />
              </Panel>
            ) : (
              <ul className="flex flex-col gap-4">
                {response.results.map((result, index) => (
                  <ResultCard key={`${result.external_id}-${index}`} result={result} index={index} />
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}