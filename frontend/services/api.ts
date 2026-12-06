const base = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api/v1";

export class ApiError extends Error {
  status: number;

  constructor(status: number) {
    super("Request failed: " + status);
    this.status = status;
  }
}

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

export type SearchBody = {
  query: string;
  method: "keyword" | "semantic" | "hybrid";
  top_k: number;
  rerank: boolean;
  filters: { source?: string; kind?: string; ransomware_use?: string };
};

export type SearchResult = {
  external_id: string;
  name: string;
  kind: string;
  source: string;
  description: string;
  url: string | null;
  score: number;
  score_type: string;
  found_by: string[];
  tactics: string[];
  ransomware_use: string | null;
};

export type SearchResponse = {
  query: string;
  method: string;
  rerank: boolean;
  total: number;
  latency_ms: number;
  results: SearchResult[];
};

export type RecordSummary = {
  external_id: string | null;
  name: string;
  kind: string;
  source: string;
  description: string;
  url: string | null;
  tactics: string[];
};

export type RecordList = {
  total: number;
  page: number;
  page_size: number;
  items: RecordSummary[];
};

export type RelatedRecord = {
  external_id: string | null;
  name: string;
  kind: string;
  relation_type: string;
  direction: "outgoing" | "incoming";
  evidence: string;
};

export type RecordDetail = {
  external_id: string | null;
  name: string;
  kind: string;
  source: string;
  description: string;
  url: string | null;
  tactics: string[];
  platforms: string[];
  aliases: string[];
  extra: Record<string, unknown>;
  source_modified: string | null;
  related_total: number;
  related: RelatedRecord[];
};

export type RecordQuery = {
  kind?: string;
  source?: string;
  tactic?: string;
  q?: string;
  page?: number;
  page_size?: number;
};

async function get<T>(path: string): Promise<T> {
  const response = await fetch(base + path, { cache: "no-store" });
  if (!response.ok) throw new ApiError(response.status);
  return response.json() as Promise<T>;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(base + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) throw new ApiError(response.status);
  return response.json() as Promise<T>;
}

export const getHealth = () => get<Health>("/health");
export const getOverview = () => get<Overview>("/dashboard/overview");
export const search = (body: SearchBody) => post<SearchResponse>("/search", body);

export function listRecords(query: RecordQuery) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return get<RecordList>("/records?" + params.toString());
}

export const getRecord = (id: string, relatedLimit = 10) =>
  get<RecordDetail>(`/records/${encodeURIComponent(id)}?related_limit=${relatedLimit}`);

export type GraphNodeData = {
  id: string;
  external_id: string | null;
  label: string;
  kind: string;
  is_center: boolean;
};

export type GraphEdgeData = {
  id: number;
  source: string;
  target: string;
  relation_type: string;
  origin: "documented" | "suggested";
  evidence: string;
};

export type GraphData = {
  center: string;
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  total_edges: number;
  shown_edges: number;
  note: string;
};

export function getGraph(center: string, relation: string, limit: number) {
  const params = new URLSearchParams({ center, limit: String(limit) });
  if (relation) params.set("relation", relation);
  return get<GraphData>("/graph?" + params.toString());
}

export type MethodStat = {
  method: string;
  rerank: boolean;
  searches: number;
  avg_latency_ms: number;
};

export type EvalSet = {
  name: string;
  query_count: number;
  results: Record<string, Record<string, number>>;
};

export type Analytics = {
  search_activity: {
    total_searches: number;
    by_method: MethodStat[];
    by_day: { day: string; searches: number }[];
    top_queries: { query: string; searches: number }[];
  };
  evaluation: EvalSet[];
  note: string;
};

export const getAnalytics = () => get<Analytics>("/analytics");

export type HistoryItem = {
  id: number;
  query: string;
  method: string;
  rerank: boolean;
  top_k: number;
  filters: Record<string, string>;
  result_count: number;
  latency_ms: number;
  created_at: string;
};

export type SavedItem = {
  external_id: string | null;
  name: string;
  kind: string;
  note: string;
  saved_at: string;
};

export const getHistory = (limit = 30) => get<HistoryItem[]>("/search/history?limit=" + limit);
export const getSaved = () => get<SavedItem[]>("/search/saved");
export const saveRecord = (externalId: string, note: string) =>
  post<SavedItem>("/search/saved", { external_id: externalId, note });

export async function unsaveRecord(externalId: string) {
  const response = await fetch(base + "/search/saved/" + encodeURIComponent(externalId), { method: "DELETE" });
  if (!response.ok) throw new ApiError(response.status);
}