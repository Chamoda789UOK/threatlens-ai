from typing import Literal

from pydantic import BaseModel


class GraphNode(BaseModel):
    id: str
    external_id: str | None
    label: str
    kind: str
    is_center: bool = False


class GraphEdge(BaseModel):
    id: int
    source: str
    target: str
    relation_type: str
    origin: Literal["documented", "suggested"] = "documented"
    evidence: str


class Graph(BaseModel):
    center: str
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    total_edges: int
    shown_edges: int
    note: str