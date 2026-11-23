"""La page des crédits cite chaque article et chaque photo réellement utilisés."""

import construire_credits as c


def test_credits_a_jour():
    assert c.SORTIE.read_text(encoding="utf-8") == c.construire(), (
        "Relancer : python3 scripts/construire_credits.py"
    )


def test_chaque_photo_de_l_accueil_est_creditee():
    dossier = c.RACINE / "frontend" / "public" / "accueil"
    assert {p.name for p in dossier.iterdir()} == {p["fichier"] for p in c.photos()}
