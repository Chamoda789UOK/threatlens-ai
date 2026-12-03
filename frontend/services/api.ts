const base = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

export type Health = {
  api: string;
  postgres: string;
  qdrant: string;
  indexed_chunks: number | null;
};

export type Overview = {
  total_records: number;
  by_kind: Record<string, number>;
  by_source: Record<string, number>;
  relationships_total: number;
  relationships_by_type: Record<string, number>;
  kev_total: number;
  kev_ransomware_known: number;
  techniques_by_tactic: Record<string, number>;
  indexed_chunks: number | null;
  note: string;
};

async function get<T>(path: string): Promise<T> {
  const response = await fetch(base + path, { cache: "no-store" });
  if (!response.ok) throw new Error("Request failed: " + response.status);
  return response.json() as Promise<T>;
}

export const getHealth = () => get<Health>("/health");
export const getOverview = () => get<Overview>("/dashboard/overview");