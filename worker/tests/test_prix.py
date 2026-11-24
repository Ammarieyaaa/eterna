"""Tests unitaires pour le pipeline P-05 : proposition de prix par l'IA.

Vérifie la formule transparente :
  - Réseaux = 45 % du documentaire, arrondi au dinar
  - Éducation = 0
  - Fourchette ± 20 %, arrondie au dinar
  - Tous les montants multiples de 1 000 (arrondi au dinar)
  - Raison non vide
  - Facteur durée longue majore le prix
  - Facteur époque ancienne majore le prix
"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from pipelines.prix import (
    FACTEUR_DUREE_COURTE,
    PRIX_BASE_MILLIMES,
    PropositionPrix,
    _arrondir_au_dinar,
    _facteur_concurrence,
    _facteur_duree,
    _facteur_epoque,
    proposer_prix,
)

# ─── Helpers ──────────────────────────────────────────────────────────────────


def _sequence(
    duree_secondes: float = 45.0, annee_tournage: int | None = 1990
) -> SimpleNamespace:
    """Faux objet séquence, avec les champs du vrai modèle (`debut_s`, `fin_s`, `annee`)."""
    return SimpleNamespace(
        debut_s=10.0, fin_s=10.0 + duree_secondes, annee=annee_tournage
    )


# ─── Tests utilitaires ─────────────────────────────────────────────────────────


class TestArrondiAuDinar:
    def test_arrondi_simple(self):
        assert _arrondir_au_dinar(60_000) == 60_000

    def test_arrondi_vers_le_haut(self):
        assert _arrondir_au_dinar(60_600) == 61_000

    def test_arrondi_vers_le_bas(self):
        assert _arrondir_au_dinar(60_400) == 60_000

    def test_multiple_de_mille(self):
        resultat = _arrondir_au_dinar(73_412)
        assert resultat % 1_000 == 0


class TestFacteurDuree:
    def test_duree_courte(self):
        facteur, _ = _facteur_duree(20)
        assert facteur == pytest.approx(0.7)

    def test_duree_normale_30s(self):
        facteur, _ = _facteur_duree(30)
        assert facteur == pytest.approx(1.0)

    def test_duree_normale_60s(self):
        facteur, _ = _facteur_duree(60)
        assert facteur == pytest.approx(1.0)

    def test_duree_longue(self):
        facteur, _ = _facteur_duree(90)
        assert facteur == pytest.approx(1.2)


class TestFacteurEpoque:
    def test_avant_1960(self):
        facteur, _ = _facteur_epoque(1950)
        assert facteur == pytest.approx(1.3)

    def test_entre_1960_et_1980(self):
        facteur, _ = _facteur_epoque(1970)
        assert facteur == pytest.approx(1.2)

    def test_entre_1980_et_2000(self):
        facteur, _ = _facteur_epoque(1990)
        assert facteur == pytest.approx(1.0)

    def test_apres_2000(self):
        facteur, _ = _facteur_epoque(2010)
        assert facteur == pytest.approx(0.9)

    def test_annee_inconnue(self):
        facteur, desc = _facteur_epoque(None)
        assert facteur == pytest.approx(1.0)
        assert "inconnue" in desc


class TestFacteurConcurrence:
    def test_aucune_sequence_proche(self):
        facteur, _ = _facteur_concurrence(0)
        assert facteur == pytest.approx(1.0)

    def test_peu_de_sequences_proches(self):
        facteur, _ = _facteur_concurrence(3)
        assert facteur == pytest.approx(0.9)

    def test_beaucoup_de_sequences_proches(self):
        facteur, _ = _facteur_concurrence(10)
        assert facteur == pytest.approx(0.8)


# ─── Tests de la proposition principale ───────────────────────────────────────


class TestProposerPrix:
    def test_retourne_proposition_prix(self):
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        assert isinstance(prop, PropositionPrix)

    def test_education_toujours_gratuit(self):
        """Règle éthique 11 : éducation = 0."""
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        assert prop.prix_education_millimes == 0

    def test_reseaux_vaut_45_pourcent_du_documentaire(self):
        """Règle 11 : réseaux = 45 % du documentaire, arrondi au dinar."""
        seq = _sequence(duree_secondes=45, annee_tournage=1990)
        prop = proposer_prix(seq, 0)
        attendu = round(prop.prix_documentaire_millimes * 0.45 / 1_000) * 1_000
        assert prop.prix_reseaux_millimes == attendu

    def test_fourchette_basse_environ_80_pourcent(self):
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        ratio = prop.fourchette_basse_millimes / prop.prix_documentaire_millimes
        assert 0.75 <= ratio <= 0.85

    def test_fourchette_haute_environ_120_pourcent(self):
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        ratio = prop.fourchette_haute_millimes / prop.prix_documentaire_millimes
        assert 1.15 <= ratio <= 1.25

    def test_fourchette_plus_moins_20_pourcent(self):
        """Fourchette exacte ± 20 % (arrondies au dinar)."""
        seq = _sequence(duree_secondes=45, annee_tournage=1990)
        prop = proposer_prix(seq, 0)
        basse_attendue = round(prop.prix_documentaire_millimes * 0.8 / 1_000) * 1_000
        haute_attendue = round(prop.prix_documentaire_millimes * 1.2 / 1_000) * 1_000
        assert prop.fourchette_basse_millimes == basse_attendue
        assert prop.fourchette_haute_millimes == haute_attendue

    def test_tous_montants_arrondis_au_dinar(self):
        """Tous les montants doivent être des multiples de 1 000."""
        seq = _sequence(duree_secondes=42, annee_tournage=1973)
        prop = proposer_prix(seq, 2)
        assert prop.prix_documentaire_millimes % 1_000 == 0
        assert prop.fourchette_basse_millimes % 1_000 == 0
        assert prop.fourchette_haute_millimes % 1_000 == 0
        assert prop.prix_reseaux_millimes % 1_000 == 0

    def test_elements_de_la_raison(self):
        """Les éléments bruts accompagnent la phrase, pour l'écrire dans chaque langue."""
        prop = proposer_prix(_sequence(duree_secondes=20, annee_tournage=1955), 7)
        assert prop.elements == {
            "duree_s": 20,
            "taille": "courte",
            "decennie": 1950,
            "epoque": "tres_ancienne",
            "proches": 7,
            "concurrence": "forte",
        }
        assert (
            proposer_prix(
                _sequence(duree_secondes=45, annee_tournage=None), 0
            ).elements["epoque"]
            == "inconnue"
        )

    def test_raison_non_vide(self):
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        assert prop.raison != ""
        assert len(prop.raison) > 5

    def test_duree_longue_majore_prix(self):
        """Une séquence longue (> 60 s) doit valoir plus qu'une normale."""
        seq_longue = _sequence(duree_secondes=90, annee_tournage=1990)
        seq_normale = _sequence(duree_secondes=45, annee_tournage=1990)
        prop_longue = proposer_prix(seq_longue, 0)
        prop_normale = proposer_prix(seq_normale, 0)
        assert (
            prop_longue.prix_documentaire_millimes
            > prop_normale.prix_documentaire_millimes
        )

    def test_duree_courte_diminue_prix(self):
        """Une séquence courte (< 30 s) doit valoir moins qu'une normale."""
        seq_courte = _sequence(duree_secondes=15, annee_tournage=1990)
        seq_normale = _sequence(duree_secondes=45, annee_tournage=1990)
        prop_courte = proposer_prix(seq_courte, 0)
        prop_normale = proposer_prix(seq_normale, 0)
        assert (
            prop_courte.prix_documentaire_millimes
            < prop_normale.prix_documentaire_millimes
        )

    def test_epoque_ancienne_majore_prix(self):
        """Une séquence avant 1960 doit valoir plus qu'une moderne."""
        seq_ancienne = _sequence(duree_secondes=45, annee_tournage=1950)
        seq_recente = _sequence(duree_secondes=45, annee_tournage=2010)
        prop_ancienne = proposer_prix(seq_ancienne, 0)
        prop_recente = proposer_prix(seq_recente, 0)
        assert (
            prop_ancienne.prix_documentaire_millimes
            > prop_recente.prix_documentaire_millimes
        )

    def test_forte_concurrence_diminue_prix(self):
        """Beaucoup de séquences proches publiées doit baisser le prix."""
        seq = _sequence()
        prop_sans = proposer_prix(seq, 0)
        prop_avec = proposer_prix(seq, 10)
        assert (
            prop_avec.prix_documentaire_millimes < prop_sans.prix_documentaire_millimes
        )

    def test_prix_documentaire_positif(self):
        """Le prix documentaire doit toujours être strictement positif."""
        seq = _sequence(duree_secondes=10, annee_tournage=2020)
        prop = proposer_prix(seq, 100)
        assert prop.prix_documentaire_millimes > 0

    def test_fourchette_basse_inferieure_au_prix(self):
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        assert prop.fourchette_basse_millimes < prop.prix_documentaire_millimes

    def test_fourchette_haute_superieure_au_prix(self):
        seq = _sequence()
        prop = proposer_prix(seq, 0)
        assert prop.fourchette_haute_millimes > prop.prix_documentaire_millimes

    def test_prix_base_duree_normale_epoque_moderne_sans_concurrence(self):
        """Cas nominal : 45 s, 1990, 0 proche → 30 DT exactement."""
        seq = _sequence(duree_secondes=45, annee_tournage=1990)
        prop = proposer_prix(seq, 0)
        # fact_duree=1.0, fact_epoque=1.0, fact_conc=1.0 → 30 000
        assert prop.prix_documentaire_millimes == 30_000

    def test_duree_nulle_traitee_comme_courte(self):
        """Durée nulle ou absente → facteur durée courte."""
        seq = _sequence(duree_secondes=0, annee_tournage=1990)
        prop = proposer_prix(seq, 0)
        attendu = round(PRIX_BASE_MILLIMES * FACTEUR_DUREE_COURTE / 1_000) * 1_000
        assert prop.prix_documentaire_millimes == attendu

    def test_annee_inconnue_traite_comme_moderne(self):
        """Année inconnue (None) → facteur époque 1,0."""
        seq_inconnue = _sequence(duree_secondes=45, annee_tournage=None)
        seq_moderne = _sequence(duree_secondes=45, annee_tournage=1990)
        prop_inc = proposer_prix(seq_inconnue, 0)
        prop_mod = proposer_prix(seq_moderne, 0)
        assert (
            prop_inc.prix_documentaire_millimes == prop_mod.prix_documentaire_millimes
        )


# ─── Avec la base : ce que l'étape « prix » du worker écrit vraiment ─────────


def _archive_avec_sequences(db, lieu="Tunis"):
    import uuid

    from app.models import Archive, Sequence, Utilisateur

    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.org",
        nom="Fonds Mémoire du Sud",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Médina de Tunis, 1973",
        langues=["fr"],
        cle_original="o.mp4",
        empreinte_sha256="0" * 64,
        statut="en_preparation",
    )
    db.add(archive)
    db.flush()
    sequences = [
        Sequence(
            archive_id=archive.id,
            numero=1,
            debut_s=0.0,
            fin_s=150.0,
            lieu=lieu,
            annee=1973,
        ),
        Sequence(
            archive_id=archive.id,
            numero=2,
            debut_s=150.0,
            fin_s=170.0,
            lieu=lieu,
            annee=1973,
        ),
    ]
    db.add_all(sequences)
    db.flush()
    return archive, sequences


def test_etape_prix_avec_les_vrais_champs_de_la_sequence(db):
    from app.models import Journal
    from sqlalchemy import select

    from pipelines.prix import proposer_prix_archive

    archive, (longue, courte) = _archive_avec_sequences(db)
    courte.prix_documentaire_millimes = 35_000  # déjà fixé par l'archiveur

    assert proposer_prix_archive(db, archive.id) == 2

    # 2 min 30, années 1970, aucune séquence proche publiée : 30 × 1,2 × 1,2 = 43,2 → 43 DT
    assert longue.prix_propose["prix_documentaire_millimes"] == 43_000
    assert longue.prix_propose["raison"] == (
        "2 min 30 (longue), années 1970 (ancienne), aucune séquence proche publiée"
    )
    assert longue.prix_propose["propose_par"] == "ia"
    assert longue.prix_documentaire_millimes == 43_000  # « Votre prix » prérempli
    # Un prix déjà fixé par l'archiveur n'est jamais écrasé.
    assert courte.prix_documentaire_millimes == 35_000
    assert courte.prix_propose["prix_documentaire_millimes"] == 25_000  # 30 × 0,7 × 1,2
    # Règle 8 : rien n'est validé à la place de l'archiveur.
    assert "prix" not in (longue.validations or {})
    ligne = db.scalars(
        select(Journal)
        .where(Journal.action == "prix.propose")
        .order_by(Journal.id.desc())
    ).first()
    assert ligne is not None and ligne.acteur == "ia"


def test_sequences_proches_deja_publiees_baissent_le_prix(db):
    from pipelines.prix import _nb_proches

    _, (publiee, _) = _archive_avec_sequences(db, lieu="Sfax")
    publiee.statut = "publiee"
    _, (nouvelle, _) = _archive_avec_sequences(db, lieu="Sfax")
    db.flush()
    assert _nb_proches(db, nouvelle) == 1
    nouvelle.lieu, nouvelle.annee = None, None
    assert _nb_proches(db, nouvelle) == 0
