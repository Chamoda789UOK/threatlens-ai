"use client";

import { useEffect, useState } from "react";
import Panel from "@/components/panel";
import { getHealth, getOverview, type Health, type Overview } from "@/services/api";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-line py-2.5 first:border-t-0">
      <dt className="text-sm text-dim">{label}</dt>
      <dd className="text-right text-sm">{value}</dd>
    </div>
  );
}

export default function SettingsView() {
  const [health, setHealth] = useState<Health | null>(null);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    getHealth()
      .then(setHealth)
      .catch(() => setOffline(true));
    getOverview()
      .then(setOverview)
      .catch(() => setOffline(true));
  }, []);

  const status = (value: string | undefined) => (offline ? "Offline" : (value ?? "Checking…"));
  const api = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-dim">System status, models, data sources and known limits.</p>

      <Panel title="System status" className="mt-6">
        <dl>
          <Row label="API address" value={api} />
          <Row label="API" value={status(health?.api)} />
          <Row label="PostgreSQL" value={status(health?.postgres)} />
          <Row label="Qdrant (vector database)" value={status(health?.qdrant)} />
          <Row
            label="Indexed chunks"
            value={health?.indexed_chunks != null ? health.indexed_chunks.toLocaleString("en-US") : "-"}
          />
          <Row label="Stored records" value={overview ? overview.total_records.toLocaleString("en-US") : "-"} />
        </dl>
      </Panel>

      <Panel title="Models" subtitle="All run locally. No paid APIs." className="mt-4">
        <dl>
          <Row label="Embeddings" value="BAAI/bge-small-en-v1.5 (384 dimensions)" />
          <Row label="Reranker" value="cross-encoder/ms-marco-MiniLM-L-6-v2" />
          <Row label="Keyword search" value="BM25" />
          <Row label="Hybrid fusion" value="Reciprocal Rank Fusion (k = 60)" />
          <Row label="Tactic classifier" value="TF-IDF + Logistic Regression (accuracy 0.71 in grouped 5-fold test)" />
        </dl>
      </Panel>

      <Panel title="Data sources" className="mt-4">
        <ul className="flex flex-col gap-2 text-sm text-dim">
          <li>MITRE ATT&CK Enterprise (STIX data from the official mitre-attack GitHub repository).</li>
          <li>CISA Known Exploited Vulnerabilities (KEV) catalogue.</li>
          <li>MITRE ATT&CK® is a registered trademark of The MITRE Corporation. Follow each source&apos;s terms and attribution rules.</li>
        </ul>
      </Panel>

      <Panel title="Known limits" className="mt-4">
        <ul className="list-disc pl-5 text-sm leading-relaxed text-dim">
          <li>Counts describe this dataset, not current real-world threat activity.</li>
          <li>CVSS severity is not available, because NVD data is not loaded.</li>
          <li>Only documented MITRE relationships are shown. No suggested links yet.</li>
          <li>Search quality tests use small question sets, so treat them as a trend, not a benchmark.</li>
          <li>The tactic classifier is weak on initial access, lateral movement and privilege escalation.</li>
        </ul>
      </Panel>
    </div>
  );
}