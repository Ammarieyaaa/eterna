"""Tests de la mesure M-05 : gardé, retouché, réécrit."""

import mesure_titres as m


def _ligne(propose: str, valide: str, par_ia: str = "true") -> dict[str, str]:
    return {
        "par_ia": par_ia,
        "titre_propose": propose,
        "titre_valide": valide,
        "description_proposee": propose,
        "description_validee": valide,
    }


def test_distance():
    assert m.distance("chat", "chats") == 1
    assert m.distance("", "abc") == 3
    assert m.distance("abc", "abd") == 1


def test_classement():
    assert m.classer("Le marché  du samedi", "Le marché du samedi") == "gardé"
    assert m.classer("Le marché du samdi", "Le marché du samedi") == "retouché"
    assert m.classer("Le marché du samedi", "Une noce à Djerba") == "réécrit"
    assert m.classer("Un titre", "") == "réécrit"


def test_sans_proposition_jamais_compte_comme_garde():
    lignes = [
        _ligne("Même titre", "Même titre"),
        _ligne("Même titre", "Même titre", par_ia="false"),
        _ligne("", "", par_ia=""),
    ]
    sortie = m.rapport(lignes, "2026-11-22")
    assert "| gardé | 1 / 1 (100 %) |" in sortie
    assert "1 sans parole" in sortie and "1 sans proposition conservée" in sortie


def test_rien_a_mesurer():
    assert "À mesurer" in m.rapport([_ligne("", "", par_ia="")], "2026-11-22")
