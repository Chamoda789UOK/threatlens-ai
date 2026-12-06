"use client";

import "@xyflow/react/dist/style.css";
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import Panel from "@/components/panel";
import { kindLabels } from "@/lib/shared";
import { ApiError, getGraph, listRecords, type GraphData, type RecordSummary } from "@/services/api";

const kindColors: Record<string, string> = {
  technique: "#3b82f6",
  malware: "#f472b6",
  tool: "#fb923c",
  group: "#8b5cf6",
  campaign: "#22d3ee",
  mitigation: "#34d399",
  vulnerability: "#ef4444",
};

const relationColors: Record<string, string> = {
  uses: "#22d3ee",
  mitigates: "#34d399",
  "subtechnique-of": "#8b5cf6",
  "attributed-to": "#fbbf24",
};

const relationNames: Record<string, string> = {
  uses: "uses",
  mitigates: "mitigates",
  "subtechnique-of": "is a sub-technique of",
  "attributed-to": "is attributed to",
};

const examples = [
  ["G0032", "Lazarus Group"],
  ["T1566", "Phishing"],
  ["S0570", "BitPaymer"],
  ["G0102", "Wizard Spider"],
];

const field =
  "h-10 rounded-lg border border-line bg-ink-900/70 px-3 text-sm text-fg outline-none focus:border-electric/60";

type NodeInfo = { label: string; kind: string; isCenter: boolean; [key: string]: unknown };
type FlowNode = Node<NodeInfo, "threat">;

const hidden = {
  left: "50%",
  top: "50%",
  transform: "translate(-50%, -50%)",
  opacity: 0,
  pointerEvents: "none" as const,
};

function ThreatNode({ data, selected }: NodeProps<FlowNode>) {
  const color = kindColors[data.kind] ?? "#8fa3c4";
  const glow = data.isCenter || selected;
  return (
    <div
      className={`rounded-xl border bg-ink-800 px-3 py-2 text-center ${
        data.isCenter ? "min-w-40 text-sm" : "max-w-44 text-xs"
      }`}
      style={{
        borderColor: color,
        boxShadow: glow ? `0 0 0 2px ${color}66, 0 0 24px ${color}55` : undefined,
      }}
    >
      <Handle type="target" position={Position.Top} style={hidden} isConnectable={false} />
      <Handle type="source" position={Position.Top} style={hidden} isConnectable={false} />
      <p className="truncate font-medium">{data.label}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-wider" style={{ color }}>
        {kindLabels[data.kind] ?? data.kind}
      </p>
    </div>
  );
}

const nodeTypes = { threat: ThreatNode };

function layout(graph: GraphData) {
  const others = graph.nodes
    .filter((node) => node.id !== graph.center)
    .sort((a, b) => a.kind.localeCompare(b.kind) || a.label.localeCompare(b.label));
  const positions = new Map<string, { x: number; y: number }>();
  positions.set(graph.center, { x: 0, y: 0 });

  let index = 0;
  let ring = 0;
  while (index < others.length) {
    const radius = 230 + ring * 190;
    const capacity = Math.max(8, Math.floor((2 * Math.PI * radius) / 170));
    const count = Math.min(capacity, others.length - index);
    for (let i = 0; i < count; i++) {
      const angle = (2 * Math.PI * i) / count + ring * 0.4;
      positions.set(others[index + i].id, {
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius,
      });
    }
    index += count;
    ring += 1;
  }
  return positions;
}

function buildFlow(graph: GraphData) {
  const positions = layout(graph);
  const nodes: FlowNode[] = graph.nodes.map((node) => ({
    id: node.id,
    type: "threat",
    position: positions.get(node.id) ?? { x: 0, y: 0 },
    data: { label: node.label, kind: node.kind, isCenter: node.id === graph.center },
  }));
  const edges: Edge[] = graph.edges.map((edge) => ({
    id: String(edge.id),
    source: edge.source,
    target: edge.target,
    type: "straight",
    style: {
      stroke: relationColors[edge.relation_type] ?? "#8fa3c4",
      strokeWidth: 1.6,
      strokeDasharray: edge.origin === "suggested" ? "6 4" : undefined,
    },
  }));
  return { nodes, edges };
}

function Picker({ onPick }: { onPick: (id: string) => void }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<RecordSummary[]>([]);

  useEffect(() => {
    const clean = text.trim();
    if (clean.length < 2) {
      setItems([]);
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      listRecords({ q: clean, page_size: 6 })
        .then((result) => {
          if (active) setItems(result.items);
        })
        .catch(() => {
          if (active) setItems([]);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [text]);

  return (
    <div className="relative min-w-60 flex-1">
      <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-dim" />
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={100}
        placeholder="Pick a record: name or ID…"
        className={`${field} w-full pl-9`}
      />
      {items.length > 0 && (
        <ul className="glass absolute z-30 mt-1 w-full overflow-hidden rounded-xl border border-line">
          {items.map((item, index) => (
            <li key={`${item.external_id}-${index}`}>
              <button
                type="button"
                onClick={() => {
                  setText("");
                  setItems([]);
                  onPick(item.external_id ?? "");
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-white/5"
              >
                <span className="truncate">{item.name}</span>
                <span className="text-xs text-dim">{kindLabels[item.kind] ?? item.kind}</span>
                <span className="ml-auto font-mono text-xs text-cyan-glow">{item.external_id}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Selection = { type: "node" | "edge"; id: string } | null;

export default function GraphView() {
  const router = useRouter();
  const params = useSearchParams();
  const center = params.get("center") ?? "";

  const [relation, setRelation] = useState("");
  const [limit, setLimit] = useState(30);
  const [graph, setGraph] = useState<GraphData | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "missing" | "failed">("idle");
  const [selection, setSelection] = useState<Selection>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    if (!center) {
      setGraph(null);
      setStatus("idle");
      return;
    }
    let active = true;
    setStatus("loading");
    setSelection(null);
    getGraph(center, relation, limit)
      .then((data) => {
        if (!active) return;
        setGraph(data);
        setStatus("ready");
      })
      .catch((error) => {
        if (active) setStatus(error instanceof ApiError && error.status === 404 ? "missing" : "failed");
      });
    return () => {
      active = false;
    };
  }, [center, relation, limit, reload]);

  const flow = useMemo(() => (graph ? buildFlow(graph) : null), [graph]);

  function goTo(id: string) {
    if (id) router.push("/knowledge-graph?center=" + encodeURIComponent(id));
  }

  const selectedNode =
    graph && selection?.type === "node" ? graph.nodes.find((node) => node.id === selection.id) : null;
  const selectedEdge =
    graph && selection?.type === "edge" ? graph.edges.find((edge) => String(edge.id) === selection.id) : null;
  const edgeSource = selectedEdge && graph ? graph.nodes.find((node) => node.id === selectedEdge.source) : null;
  const edgeTarget = selectedEdge && graph ? graph.nodes.find((node) => node.id === selectedEdge.target) : null;

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold tracking-tight">Knowledge Graph</h1>
      <p className="mt-1 text-sm text-dim">
        Documented relationships from MITRE ATT&CK. Click a record or a line to see more.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <Picker onPick={goTo} />
        <select value={relation} onChange={(event) => setRelation(event.target.value)} className={field} aria-label="Relationship">
          <option value="">All relationships</option>
          <option value="uses">Uses</option>
          <option value="mitigates">Mitigates</option>
          <option value="subtechnique-of">Sub-technique of</option>
          <option value="attributed-to">Attributed to</option>
        </select>
        <select value={limit} onChange={(event) => setLimit(Number(event.target.value))} className={field} aria-label="Links to show">
          {[10, 30, 60, 100].map((n) => (
            <option key={n} value={n}>
              Show {n} links
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-dim">
        {Object.entries(kindColors)
          .filter(([kind]) => kind !== "vulnerability")
          .map(([kind, color]) => (
            <span key={kind} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
              {kindLabels[kind]}
            </span>
          ))}
        <span className="hidden h-4 w-px bg-line sm:block" />
        {Object.entries(relationColors).map(([name, color]) => (
          <span key={name} className="flex items-center gap-1.5">
            <span className="h-0.5 w-5" style={{ background: color }} />
            {name.replace(/-/g, " ")}
          </span>
        ))}
      </div>

      <div className="mt-4">
        {status === "idle" && (
          <Panel title="Choose a record to explore" subtitle="Pick one above, or start from an example.">
            <div className="flex flex-wrap gap-2">
              {examples.map(([id, name]) => (
                <button
                  key={id}
                  onClick={() => goTo(id)}
                  className="rounded-full border border-line px-3 py-1 text-sm text-dim transition hover:border-electric/50 hover:text-fg"
                >
                  {name} <span className="font-mono text-xs text-cyan-glow">{id}</span>
                </button>
              ))}
            </div>
          </Panel>
        )}

        {status === "loading" && <div className="h-[70vh] min-h-[520px] animate-pulse rounded-2xl border border-line bg-ink-900/60" />}

        {status === "missing" && (
          <Panel title="Record not found" subtitle={`No record has the ID ${center}.`}>
            <span />
          </Panel>
        )}

        {status === "failed" && (
          <Panel title="Could not load the graph" subtitle="The API did not answer. Check that the API server is running.">
            <button
              onClick={() => setReload((n) => n + 1)}
              className="rounded-lg bg-electric px-4 py-2 text-sm font-medium transition hover:bg-electric/80"
            >
              Retry
            </button>
          </Panel>
        )}

        {status === "ready" && graph && flow && (
          <>
            <p className="mb-3 text-sm text-dim">
              Showing {graph.shown_edges} of {graph.total_edges} documented relationships.
              {graph.total_edges > graph.shown_edges && " Increase “Show links” to see more."}
            </p>
            <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
              <div className="h-[70vh] min-h-[520px] overflow-hidden rounded-2xl border border-line">
                <ReactFlow
                  key={`${graph.center}-${relation}-${graph.shown_edges}`}
                  nodes={flow.nodes}
                  edges={flow.edges}
                  nodeTypes={nodeTypes}
                  fitView
                  fitViewOptions={{ padding: 0.2 }}
                  minZoom={0.15}
                  nodesConnectable={false}
                  onNodeClick={(_, node) => setSelection({ type: "node", id: node.id })}
                  onEdgeClick={(_, edge) => setSelection({ type: "edge", id: edge.id })}
                  onPaneClick={() => setSelection(null)}
                >
                  <Background color="#1e2d4d" gap={24} />
                  <Controls showInteractive={false} />
                </ReactFlow>
              </div>

              <Panel title="Details" subtitle="Select a record or a line">
                {!selectedNode && !selectedEdge && (
                  <p className="text-sm text-dim">Nothing selected. Click a record or a line in the graph.</p>
                )}

                {selectedNode && (
                  <div className="flex flex-col gap-3">
                    <div>
                      <p className="font-medium">{selectedNode.label}</p>
                      <p className="mt-1 text-xs text-dim">
                        {kindLabels[selectedNode.kind] ?? selectedNode.kind} ·{" "}
                        <span className="font-mono text-cyan-glow">{selectedNode.external_id}</span>
                      </p>
                    </div>
                    <Link
                      href={"/threats/" + encodeURIComponent(selectedNode.external_id ?? "")}
                      className="rounded-lg border border-line px-3 py-2 text-center text-sm transition hover:border-electric/50"
                    >
                      Open full details
                    </Link>
                    {selectedNode.id !== graph.center && (
                      <button
                        onClick={() => goTo(selectedNode.external_id ?? "")}
                        className="rounded-lg bg-electric px-3 py-2 text-sm font-medium transition hover:bg-electric/80"
                      >
                        Explore its connections
                      </button>
                    )}
                  </div>
                )}

                {selectedEdge && edgeSource && edgeTarget && (
                  <div className="flex flex-col gap-3">
                    <p className="text-sm">
                      <span className="font-medium">{edgeSource.label}</span>{" "}
                      <span style={{ color: relationColors[selectedEdge.relation_type] }}>
                        {relationNames[selectedEdge.relation_type] ?? selectedEdge.relation_type}
                      </span>{" "}
                      <span className="font-medium">{edgeTarget.label}</span>
                    </p>
                    <p className="text-xs leading-relaxed text-dim">
                      {selectedEdge.evidence || "No description provided by the source."}
                    </p>
                    <span className="w-fit rounded-full border border-emerald-400/30 px-2 py-0.5 text-xs text-emerald-300">
                      {selectedEdge.origin === "documented" ? "Documented" : "Suggested"}
                    </span>
                  </div>
                )}
              </Panel>
            </div>
            <p className="mt-3 text-xs text-dim">{graph.note}</p>
          </>
        )}
      </div>
    </div>
  );
}