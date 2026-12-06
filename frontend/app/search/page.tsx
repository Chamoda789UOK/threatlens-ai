import { Suspense } from "react";
import SearchView from "@/components/search-view";

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl border border-line bg-ink-900/60" />}>
      <SearchView />
    </Suspense>
  );
}