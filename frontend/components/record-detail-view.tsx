"use client";

import { ArrowLeft, ExternalLink, Network } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import Panel from "@/components/panel";
import { kindLabels, safeUrl } from "@/lib/shared";
import { ApiError, getRecord, type RecordDetail, type RelatedRecord } from "@/services/api";
import SaveButton from "@/components/save-button";

const relationText: Record<string, [string, string]> = {
  uses: ["Uses", "Used by"],
  mitigates: ["Mitigates", "Mitigated by"],
  "subtechnique-of": ["Sub-technique of", "Sub-techniques"],
  "attributed-to": ["Attributed to", "Attributed to this record"],
};

function asText(value: unknown) {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.join(", ");
  return "";
}

function groupRelated(related: RelatedRecord[]) {
  const groups = new Map<string, { title: string; items: RelatedRecord[] }>();
  for (const item of related) {
    const key = `${item.direction}:${item.relation_type}`;
    const labels = relationText[item.relation_type];
    const title = labels ? labels[item.direction === "outgoing" ? 0 : 1] : item.relation_type;
    const group = groups.get(key) ?? { title, items: [] };
    group.items.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function Fact({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-dim">{label}</dt>
      <dd className="mt-0.5 text-sm">{value}</dd>
    </div>
  );
}

export default function RecordDetailView({ id }: { id: string }) {
  const [record, setRecord] = useState<RecordDetail | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "failed">("loading");
  const [limit, setLimit] = useState(10);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    getRecord(id, limit)
      .then((result) => {
        if (!active) return;
        setRecord(result);
        setStatus("ready");
      })
      .catch((error) => {
        if (active) setStatus(error instanceof ApiError && error.status === 404 ? "missing" : "failed");
      });
    return () => {
      active = false;
    };
  }, [id, limit, reload]);

  const back = (
    <Link href="/threats" className="mb-4 inline-flex items-center gap-1 text-sm text-dim hover:text-fg">
      <ArrowLeft size={15} /> All threats
    </Link>
  );

  if (status === "loading") {
    return (
      <div className="mx-auto max-w-4xl animate-pulse">
        <div className="h-10 w-1/2 rounded-lg bg-ink-900/60" />
        <div className="mt-6 h-48 rounded-2xl border border-line bg-ink-900/60" />
        <div className="mt-4 h-64 rounded-2xl border border-line bg-ink-900/60" />
      </div>
    );
  }

  if (status === "missing") {
    return (
      <div className="mx-auto max-w-4xl">
        {back}
        <Panel title="Record not found" subtitle={`No record has the ID ${id}.`}>
          <span />
        </Panel>
      </div>
    );
  }

  if (status === "failed" || !record) {
    return (
      <div className="mx-auto max-w-4xl">
        {back}
        <Panel title="Could not load this record" subtitle="The API did not answer. Check that the API server is running.">
          <button
            onClick={() => {
              setStatus("loading");
              setReload((n) => n + 1);
            }}
            className="rounded-lg bg-electric px-4 py-2 text-sm font-medium transition hover:bg-electric/80"
          >
            Retry
          </button>
        </Panel>
      </div>
    );
  }

  const link = safeUrl(record.url);
  const isKev = record.source === "cisa_kev";
  const ransomware = asText(record.extra.ransomware_use);
  const groups = groupRelated(record.related);
  const canShowMore = record.related.length < record.related_total && limit < 100;

  return (
    <div className="mx-auto max-w-4xl">
      {back}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{record.name}</h1>
            <span className="rounded-md bg-electric/15 px-2 py-0.5 text-xs text-electric">
              {kindLabels[record.kind] ?? record.kind}
            </span>
          </div>
          <p className="mt-1 text-sm text-dim">
            <span className="font-mono text-cyan-glow">{record.external_id}</span> ·{" "}
            {isKev ? "CISA KEV" : "MITRE ATT&CK"}
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <SaveButton id={record.external_id ?? ""} />
          {record.related_total > 0 && (
            <Link
              href={"/knowledge-graph?center=" + encodeURIComponent(record.external_id ?? "")}
              className="flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-dim transition hover:border-electric/50 hover:text-fg"
            >
              <Network size={14} /> View in graph
            </Link>
          )}
          {link && (
            <a
              href={link}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-cyan-glow hover:underline"
            >
              Source <ExternalLink size={13} />
            </a>
          )}
        </div>
      </div>

      <Panel title="Description" className="mt-6">
        <p className="whitespace-pre-line text-sm leading-relaxed text-dim">{record.description}</p>
        {record.tactics.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {record.tactics.map((name) => (
              <span key={name} className="rounded-full border border-line px-2 py-0.5 text-xs text-dim">
                {name.replace(/-/g, " ")}
              </span>
            ))}
          </div>
        )}
      </Panel>

      <Panel title="Details" className="mt-4">
        <dl className="grid gap-4 sm:grid-cols-2">
          <Fact label="Platforms" value={record.platforms.join(", ")} />
          <Fact label="Aliases" value={record.aliases.join(", ")} />
          {isKev && <Fact label="Vendor" value={asText(record.extra.vendor)} />}
          {isKev && <Fact label="Product" value={asText(record.extra.product)} />}
          {isKev && (
            <Fact
              label="Ransomware use (CISA)"
              value={ransomware === "Known" ? "Known" : "Unknown (no evidence recorded)"}
            />
          )}
          {isKev && <Fact label="Weakness types (CWE)" value={asText(record.extra.cwes)} />}
          {isKev && <Fact label="Required action" value={asText(record.extra.required_action)} />}
          <Fact
            label={isKev ? "Added to CISA KEV" : "Last modified (source)"}
            value={(record.source_modified ?? "").slice(0, 10)}
          />
        </dl>
        {isKev && (
          <p className="mt-4 text-xs text-dim">
            Listing in CISA KEV means CISA has evidence of exploitation. CVSS severity is not shown because this
            project has not loaded NVD data.
          </p>
        )}
      </Panel>

      <Panel
        title="Documented relationships"
        subtitle={
          record.related_total > 0
            ? `${record.related_total} in total, from MITRE ATT&CK`
            : isKev
              ? "CISA KEV does not provide relationships."
              : "No relationships documented for this record."
        }
        className="mt-4"
      >
        <div className="flex flex-col gap-6">
          {groups.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-sm font-medium">{group.title}</h3>
              <ul className="flex flex-col gap-2">
                {group.items.map((item, index) => (
                  <li key={`${item.external_id}-${index}`} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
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
                      <span className="ml-auto rounded-full border border-emerald-400/30 px-2 py-0.5 text-xs text-emerald-300">
                        Documented
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-dim">
                      {item.evidence || "No description provided by the source."}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {canShowMore && (
          <button
            onClick={() => setLimit(100)}
            className="mt-4 rounded-lg border border-line px-4 py-2 text-sm transition hover:border-electric/50"
          >
            Show more
          </button>
        )}
      </Panel>
    </div>
  );
}