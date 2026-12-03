import { Suspense } from "react";
import RecordDetailView from "@/components/record-detail-view";

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecordDetailView id={id} />;
}

export default function RecordPage({ params }: PageProps<"/threats/[id]">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-line bg-ink-900/60" />}>
      <Detail params={params} />
    </Suspense>
  );
}