"""Modèles simulés du test de bout en bout (CI-05) : sans base, sans modèle."""

import math

import pytest

from app.core.config import settings
from app.models.sequences import DIMENSION_VECTEUR
from app.services import embeddings
from app.services.simules import PHRASES, segments_simules, vecteur_simule


def cosinus(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=True))


def test_vecteur_de_norme_1_et_de_la_bonne_dimension():
    v = vecteur_simule("Le marché de la médina")
    assert len(v) == DIMENSION_VECTEUR
    assert math.isclose(math.sqrt(sum(x * x for x in v)), 1.0)


def test_texte_sans_mot_donne_quand_meme_un_vecteur():
    v = vecteur_simule("")
    assert math.isclose(math.sqrt(sum(x * x for x in v)), 1.0)


def test_deterministe():
    assert vecteur_simule("un marché à Tunis") == vecteur_simule("un marché à Tunis")


def test_la_recherche_retrouve_le_passage_qui_parle_du_marche():
    requete = vecteur_simule("un marché à Tunis")
    marche = vecteur_simule(PHRASES[0])  # « Le marché de la médina… »
    mariage = vecteur_simule(PHRASES[4])  # « La musique d'un mariage… »
    assert cosinus(requete, marche) > cosinus(requete, mariage)


def test_accents_et_casse_ignores_comme_au_pluriel():
    assert cosinus(vecteur_simule("MARCHÉ"), vecteur_simule("marches")) > 0.9


def test_segments_ordonnes_sans_chevauchement_et_dans_la_duree():
    segments = segments_simules(45.0)
    assert len(segments) >= 6
    for (_, fin, _), (debut, _, _) in zip(segments, segments[1:], strict=False):
        assert debut >= fin
    assert segments[-1][1] <= 45.0


def test_video_tres_courte_garde_une_phrase():
    assert len(segments_simules(2.0)) == 1


def test_les_embeddings_utilisent_les_vecteurs_simules_si_demande(monkeypatch):
    monkeypatch.setattr(settings, "modeles_simules", True)
    # Aucun modèle n'est chargé : un appel réel échouerait sans les poids.
    assert embeddings.vecteur_requete("le marché") == vecteur_simule("le marché")
    assert embeddings.vecteurs_passages(["a", "b"]) == [
        vecteur_simule("a"),
        vecteur_simule("b"),
    ]


def test_un_modele_fourni_passe_avant_la_simulation(monkeypatch):
    monkeypatch.setattr(settings, "modeles_simules", True)

    class Faux:
        def encode(self, textes, **_):
            return [[1.0] + [0.0] * (DIMENSION_VECTEUR - 1) for _ in textes]

    assert embeddings.vecteur_requete("x", Faux())[0] == pytest.approx(1.0)
