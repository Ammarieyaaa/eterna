"""Messages d'erreur de l'API dans la langue du site (PX-02d)."""

import ast
from pathlib import Path

import pytest

from app.services.traductions import (
    MESSAGES,
    MOTIFS,
    langue_de,
    traduire,
    traduire_detail,
)

DOSSIER_APP = Path(__file__).resolve().parents[1] / "app"


def test_langue_lue_dans_le_cookie_francais_par_defaut():
    assert langue_de({"eterna-langue": "ar"}) == "ar"
    assert langue_de({"eterna-langue": "EN"}) == "en"
    assert langue_de({"eterna-langue": "wo"}) == "fr"
    assert langue_de({}) == "fr"


def test_message_connu_traduit_inconnu_garde_tel_quel():
    assert traduire("Licence introuvable.", "en") == "Licence not found."
    assert traduire("Licence introuvable.", "ar") == "الترخيص غير موجود."
    assert traduire("Licence introuvable.", "fr") == "Licence introuvable."
    assert (
        traduire("Un message que personne n'a prévu.", "en")
        == "Un message que personne n'a prévu."
    )


def test_messages_avec_une_valeur():
    assert (
        traduire("Code incorrect. Il reste 2 essais.", "en")
        == "Incorrect code. 2 attempt(s) left."
    )
    assert traduire("Région inconnue : Mars", "ar") == "منطقة غير معروفة: Mars"


def test_detail_objet_traduit_son_message():
    detail = {
        "message": "Toutes les étapes doivent être validées avant de signer.",
        "etapes_manquantes": ["prix"],
    }
    traduit = traduire_detail(detail, "en")
    assert traduit == {
        "message": "All steps must be approved before signing.",
        "etapes_manquantes": ["prix"],
    }
    assert traduire_detail([{"msg": "x"}], "en") == [{"msg": "x"}]


def test_chaque_message_traduit_existe_dans_le_code():
    """Une clé recopiée de travers ne traduirait jamais rien : chacune doit être dans app/."""
    # Les chaînes telles que Python les assemble (un long message peut tenir sur plusieurs lignes).
    textes = {
        noeud.value
        for p in DOSSIER_APP.rglob("*.py")
        if p.name != "traductions.py"
        for noeud in ast.walk(ast.parse(p.read_text(encoding="utf-8")))
        if isinstance(noeud, ast.Constant) and isinstance(noeud.value, str)
    }
    absents = [message for message in MESSAGES if message not in textes]
    assert absents == []


def test_traductions_completes_et_sans_tiret_cadratin():
    for message, traductions in MESSAGES.items():
        assert set(traductions) == {"en", "ar"}, message
        for texte in traductions.values():
            assert texte.strip() and "—" not in texte, message
    for _, traductions in MOTIFS:
        assert set(traductions) == {"en", "ar"}


def test_gestionnaire_traduit_et_garde_l_original():
    """De bout en bout : le cookie choisit la langue, `detail_fr` garde l'original."""
    pytest.importorskip(
        "argon2"
    )  # dépendances de l'API (installées dans Docker et en CI)
    from fastapi import FastAPI, HTTPException
    from fastapi.testclient import TestClient
    from starlette.exceptions import HTTPException as StarletteHTTPException

    from app.main import erreur_traduite

    essai = FastAPI()
    essai.add_exception_handler(StarletteHTTPException, erreur_traduite)

    @essai.get("/licence")
    def licence():
        raise HTTPException(404, "Licence introuvable.")

    client = TestClient(essai)
    client.cookies.set("eterna-langue", "en")
    reponse = client.get("/licence")
    assert reponse.status_code == 404
    assert reponse.json() == {
        "detail": "Licence not found.",
        "detail_fr": "Licence introuvable.",
    }
    client.cookies.set("eterna-langue", "fr")
    assert client.get("/licence").json()["detail"] == "Licence introuvable."
