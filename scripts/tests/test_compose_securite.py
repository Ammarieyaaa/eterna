"""PX-12, points 1 et 2 : qui peut joindre quoi, lu dans docker-compose.yml."""

import re
from pathlib import Path

RACINE = Path(__file__).resolve().parents[2]


def _blocs() -> dict[str, str]:
    texte = (RACINE / "docker-compose.yml").read_text(encoding="utf-8")
    services = texte.split("\nservices:\n", 1)[1].split("\nnetworks:\n", 1)[0]
    morceaux = re.split(r"(?m)^  ([a-z][a-z-]*):\n", services)
    return dict(zip(morceaux[1::2], morceaux[2::2], strict=True))


def _reseaux(bloc: str) -> set[str]:
    trouve = re.search(r"(?m)^    networks: \[(.+)\]$", bloc)
    assert trouve, "chaque service déclare ses réseaux"
    return {r.strip() for r in trouve.group(1).split(",")}


def test_redis_protege_et_hors_de_portee_de_l_interface():
    b = _blocs()
    assert "--requirepass" in b["redis"]
    assert not _reseaux(b["web"]) & _reseaux(b["redis"])
    assert not _reseaux(b["web"]) & _reseaux(b["db"])


def test_modele_de_langue_joignable_par_le_worker_seulement():
    b = _blocs()
    modele = _reseaux(b["llm"])
    assert {n for n in b if n != "llm" and _reseaux(b[n]) & modele} == {"worker"}
    assert "ports:" not in b["llm"]


def test_caddy_ne_joint_ni_la_base_ni_redis():
    prod = (RACINE / "docker-compose.prod.yml").read_text(encoding="utf-8")
    assert "networks: [facade, fichiers]" in prod
