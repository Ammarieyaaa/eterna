"""Embeddings (P-06) avec un modèle simulé : aucun poids, aucun réseau."""

import math
import sys
import uuid
from types import SimpleNamespace

import pytest
from app.models import (
    Archive,
    Journal,
    Segment,
    Sequence,
    SousTitre,
    TachePreparation,
    Utilisateur,
)
from app.services import embeddings
from app.services.embeddings import (
    vecteur_passage,
    vecteur_requete,
    vecteurs_passages,
)
from pipelines.embeddings import indexer_archive, texte_a_indexer
from sqlalchemy import select, text

DIM = 768
# Le modèle simulé place chaque thème sur son propre axe.
THEMES = ["neige", "marché", "mariage"]


class ModeleSimule:
    """Imite `SentenceTransformer.encode` : un axe par thème, vecteurs NON normalisés."""

    def __init__(self, dimension=DIM):
        self.dimension = dimension
        self.textes = []
        self.options = None

    def encode(self, textes, **options):
        self.textes.extend(textes)
        self.options = options
        vecteurs = []
        for t in textes:
            v = [0.0] * self.dimension
            for i, theme in enumerate(THEMES):
                if theme in t.lower():
                    v[i] += 3.0
            v[-1] = 1.0  # jamais nul
            vecteurs.append(v)
        return vecteurs


def _norme(v):
    return math.sqrt(sum(x * x for x in v))


# --- Service partagé -------------------------------------------------------------


def test_vecteurs_de_768_dimensions_normalises():
    v = vecteur_passage("Ça faisait trois jours qu'il neigeait", ModeleSimule())
    assert len(v) == DIM
    assert _norme(v) == pytest.approx(1.0)


def test_prefixes_e5_respectes():
    modele = ModeleSimule()
    vecteurs_passages(["  la neige à Montréal "], modele)
    vecteur_requete("un marché à Dakar", modele)
    assert modele.textes == ["passage: la neige à Montréal", "query: un marché à Dakar"]
    assert modele.options["normalize_embeddings"] is True


def test_liste_vide_sans_appel_au_modele():
    modele = ModeleSimule()
    assert vecteurs_passages([], modele) == []
    assert modele.textes == []


def test_mauvaise_dimension_refusee():
    with pytest.raises(ValueError, match="768"):
        vecteur_requete("neige", ModeleSimule(dimension=384))


def test_modele_charge_une_fois_et_hors_ligne(monkeypatch):
    appels = []

    class TransformerSimule:
        def __init__(self, nom, **options):
            appels.append((nom, options))

    monkeypatch.setitem(
        sys.modules,
        "sentence_transformers",
        SimpleNamespace(SentenceTransformer=TransformerSimule),
    )
    embeddings.charger_modele.cache_clear()
    try:
        assert embeddings.charger_modele() is embeddings.charger_modele()
    finally:
        embeddings.charger_modele.cache_clear()

    assert len(appels) == 1
    nom, options = appels[0]
    assert nom == "intfloat/multilingual-e5-base"
    # Règle 5 : jamais de téléchargement pendant l'indexation ou la recherche.
    assert options["local_files_only"] is True
    assert options["device"] == "cpu"


# --- Texte indexé ----------------------------------------------------------------


def test_texte_indexe_original_plus_sous_titre_francais():
    segment = Segment(debut_s=10.0, fin_s=14.0, texte="الثلج طاح ثلاث أيام")
    sous_titres = [
        SousTitre(debut_s=9.0, fin_s=12.0, texte="Il a neigé trois jours"),
        SousTitre(debut_s=12.0, fin_s=15.0, texte="sans s'arrêter"),
        SousTitre(debut_s=20.0, fin_s=22.0, texte="hors du segment"),
    ]
    assert (
        texte_a_indexer(segment, sous_titres)
        == "الثلج طاح ثلاث أيام Il a neigé trois jours sans s'arrêter"
    )


def test_texte_indexe_sans_sous_titre():
    segment = Segment(debut_s=0.0, fin_s=2.0, texte="  Bonjour  ")
    assert texte_a_indexer(segment, []) == "Bonjour"


# --- Base de données -------------------------------------------------------------


def _archive(db) -> Archive:
    archiveur = Utilisateur(
        email=f"archiveur-{uuid.uuid4().hex[:8]}@exemple.tn",
        nom="Fonds Mémoire du Sud",
        role="archiveur",
        mot_de_passe_hash="x",
    )
    db.add(archiveur)
    db.flush()
    archive = Archive(
        proprietaire_id=archiveur.id,
        titre="Archives de démonstration",
        cle_original="originaux/demo.mp4",
        empreinte_sha256="0" * 64,
    )
    db.add(archive)
    db.flush()
    return archive


def _segments(db, archive, textes):
    lignes = [
        Segment(archive_id=archive.id, debut_s=i * 5.0, fin_s=i * 5.0 + 4, texte=t)
        for i, t in enumerate(textes)
    ]
    db.add_all(lignes)
    db.flush()
    return lignes


def test_indexation_ecrit_les_vecteurs_et_journalise(db):
    archive = _archive(db)
    _segments(db, archive, ["La neige à Montréal", "Le marché Sandaga"])

    assert indexer_archive(db, archive.id, ModeleSimule()) == 2

    lignes = db.scalars(select(Segment).where(Segment.archive_id == archive.id)).all()
    for s in lignes:
        assert s.vecteur is not None
        assert len(s.vecteur) == DIM
        assert _norme(s.vecteur) == pytest.approx(1.0, abs=1e-5)

    tache = db.scalars(
        select(TachePreparation).where(
            TachePreparation.archive_id == archive.id,
            TachePreparation.etape == "indexation",
        )
    ).one()
    assert (tache.statut, tache.progression) == ("terminee", 100)
    ligne = db.scalars(
        select(Journal)
        .where(Journal.objet_id == str(archive.id))
        .order_by(Journal.id.desc())
    ).first()
    assert (ligne.acteur, ligne.action) == ("ia", "indexation")


def test_sous_titre_francais_inclus_pour_un_segment_decoupe(db):
    archive = _archive(db)
    sequence = Sequence(archive_id=archive.id, numero=1, debut_s=0.0, fin_s=10.0)
    db.add(sequence)
    db.flush()
    db.add(
        Segment(
            archive_id=archive.id,
            sequence_id=sequence.id,
            debut_s=0.0,
            fin_s=4.0,
            texte="الثلج",
        )
    )
    db.add(
        SousTitre(
            sequence_id=sequence.id,
            langue="fr",
            debut_s=0.0,
            fin_s=4.0,
            texte="la neige",
        )
    )
    db.flush()

    modele = ModeleSimule()
    indexer_archive(db, archive.id, modele)
    assert modele.textes == ["passage: الثلج la neige"]


def test_recherche_par_le_sens_utilise_l_index_hnsw(db):
    archive = _archive(db)
    _segments(
        db,
        archive,
        ["Le marché Sandaga", "La neige à Montréal", "Un mariage à Sfax"],
    )
    modele = ModeleSimule()
    indexer_archive(db, archive.id, modele)

    requete = str(vecteur_requete("il neigeait", modele))
    sql = (
        "SELECT texte FROM segment WHERE archive_id = :archive "
        "ORDER BY vecteur <=> CAST(:q AS vector) LIMIT 1"
    )
    plus_proche = db.execute(
        text(sql), {"archive": archive.id, "q": requete}
    ).scalar_one()
    assert plus_proche == "La neige à Montréal"

    # Sur une petite table, PostgreSQL préfère parcourir tout : on vérifie que
    # l'index HNSW peut servir la requête de recherche dès qu'il devient utile.
    db.execute(text("SET LOCAL enable_seqscan = off"))
    plan = db.execute(
        text(
            "EXPLAIN SELECT id FROM segment "
            "ORDER BY vecteur <=> CAST(:q AS vector) LIMIT 10"
        ),
        {"q": requete},
    ).scalars()
    assert "ix_segment_vecteur_hnsw" in "\n".join(plan)


def test_echec_marque_la_tache_echouee(db):
    archive = _archive(db)
    _segments(db, archive, ["La neige"])

    with pytest.raises(ValueError, match="768"):
        indexer_archive(db, archive.id, ModeleSimule(dimension=384))

    tache = db.scalars(
        select(TachePreparation).where(
            TachePreparation.archive_id == archive.id,
            TachePreparation.etape == "indexation",
        )
    ).one()
    assert tache.statut == "echouee"
