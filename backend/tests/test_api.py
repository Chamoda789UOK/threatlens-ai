import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.database.session import engine, get_db
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(autouse=True)
def rollback_session():
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint", expire_on_commit=False)

    def override():
        yield session

    app.dependency_overrides[get_db] = override
    yield
    app.dependency_overrides.clear()
    session.close()
    transaction.rollback()
    connection.close()


def test_health(client):
    data = client.get("/api/v1/health").json()
    assert data["api"] == "ok"
    assert data["postgres"] == "ok"
    assert data["qdrant"] == "ok"


def test_search_rejects_bad_input(client):
    response = client.post("/api/v1/search", json={"query": "a", "top_k": 500})
    assert response.status_code == 422


def test_search_returns_requested_count(client):
    response = client.post("/api/v1/search", json={"query": "phishing", "method": "hybrid", "top_k": 5})
    assert response.status_code == 200
    body = response.json()
    assert 0 < len(body["results"]) <= 5
    assert body["results"][0]["score_type"] == "rrf"


def test_exact_id_comes_first(client):
    body = client.post("/api/v1/search", json={"query": "T1566", "method": "hybrid", "top_k": 5}).json()
    assert body["results"][0]["external_id"] == "T1566"


def test_search_filters_are_respected(client):
    body = client.post(
        "/api/v1/search",
        json={
            "query": "remote code execution",
            "method": "semantic",
            "top_k": 10,
            "filters": {"source": "cisa_kev", "ransomware_use": "Known"},
        },
    ).json()
    assert body["results"]
    assert all(r["source"] == "cisa_kev" and r["ransomware_use"] == "Known" for r in body["results"])


def test_search_is_logged(client):
    client.post("/api/v1/search", json={"query": "lateral movement", "top_k": 3})
    history = client.get("/api/v1/search/history").json()
    assert history[0]["query"] == "lateral movement"


def test_unknown_record_returns_404(client):
    assert client.get("/api/v1/records/DOESNOTEXIST").status_code == 404


def test_records_filter_by_kind(client):
    body = client.get("/api/v1/records", params={"kind": "group", "page_size": 5}).json()
    assert body["total"] > 0
    assert len(body["items"]) == 5
    assert all(item["kind"] == "group" for item in body["items"])


def test_record_detail_has_relationships(client):
    body = client.get("/api/v1/records/T1566").json()
    assert body["name"] == "Phishing"
    assert body["related_total"] > 0


def test_graph_edges_are_documented_and_connected(client):
    body = client.get("/api/v1/graph", params={"center": "G0032", "limit": 5}).json()
    assert body["shown_edges"] <= 5
    assert all(edge["origin"] == "documented" for edge in body["edges"])
    node_ids = {node["id"] for node in body["nodes"]}
    assert all(edge["source"] in node_ids and edge["target"] in node_ids for edge in body["edges"])


def test_dashboard_counts_are_consistent(client):
    body = client.get("/api/v1/dashboard/overview").json()
    assert body["total_records"] == sum(body["by_kind"].values())
    assert body["total_records"] == sum(body["by_source"].values())


def test_save_and_remove_record(client):
    saved = client.post("/api/v1/search/saved", json={"external_id": "T1566", "note": "test"})
    assert saved.status_code == 201
    assert any(item["external_id"] == "T1566" for item in client.get("/api/v1/search/saved").json())
    assert client.delete("/api/v1/search/saved/T1566").status_code == 204
    assert client.post("/api/v1/search/saved", json={"external_id": "NOPE"}).status_code == 404
    
def test_compare_returns_four_methods(client):
    body = client.post("/api/v1/search/compare", json={"query": "phishing", "top_k": 3}).json()
    assert [m["name"] for m in body["methods"]] == ["keyword", "semantic", "hybrid", "hybrid_rerank"]
    assert all(len(m["results"]) <= 3 for m in body["methods"])