import { Suspense } from "react";
import GraphView from "@/components/graph-view";

export default function KnowledgeGraphPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl border border-line bg-ink-900/60" />}>
      <GraphView />
    </Suspense>
  );
}