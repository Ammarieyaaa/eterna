from fastapi.testclient import TestClient

from app.main import app


def test_health():
    reponse = TestClient(app).get("/health")
    assert reponse.status_code == 200
    assert reponse.json() == {"statut": "ok"}
