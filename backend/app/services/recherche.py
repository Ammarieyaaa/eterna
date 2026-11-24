"""Recherche par le sens (pgvector) et fiche publique d'une séquence.

Règles 1 et 10 : toutes les requêtes passent par la vue `sequences_visibles`, jamais par
la table `sequence`. Une séquence non publiée, d'une archive aux droits non confirmés,
avec une personne filmée sans accord ou une demande de retrait en cours n'apparaît ni
dans les résultats, ni dans une fiche, ni dans les « similaires ».

Règle 6 : la fiche dit qui a vérifié la transcription, ou qu'elle n'est pas relue.
"""

from __future__ import annotations

import re
import unicodedata
import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models import Archive, Segment, Sequence, SousTitre, Utilisateur
from app.services.embeddings import vecteur_requete
from app.services.stockage import lien_signe

PAR_PAGE = 20
NOMBRE_SIMILAIRES = 5

# Provisoire : le schéma n'a pas encore de colonne « région ». On rattache le lieu
# (« Dakar, Sénégal », « Montréal, Québec »…) à une région par mots-clés.
REGIONS: dict[str, tuple[str, ...]] = {
    "Afrique de l'Ouest": (
        "Sénégal",
        "Dakar",
        "Mali",
        "Bamako",
        "Côte d'Ivoire",
        "Abidjan",
        "Burkina",
        "Ouagadougou",
        "Niger",
        "Niamey",
        "Guinée",
        "Conakry",
        "Bénin",
        "Cotonou",
        "Togo",
        "Lomé",
    ),
    "Maghreb": (
        "Tunisie",
        "Tunis",
        "Sfax",
        "Sousse",
        "Gabès",
        "Kairouan",
        "Djerba",
        "Algérie",
        "Alger",
        "Oran",
        "Kabylie",
        "Maroc",
        "Rabat",
        "Casablanca",
        "Fès",
        "Marrakech",
        "Mauritanie",
        "Nouakchott",
    ),
    "Amérique du Nord": (
        "Québec",
        "Montréal",
        "Canada",
        "Acadie",
        "Moncton",
        "Louisiane",
    ),
    "Caraïbes": (
        "Haïti",
        "Port-au-Prince",
        "Martinique",
        "Guadeloupe",
        "Fort-de-France",
    ),
    "Proche-Orient": ("Liban", "Beyrouth", "Syrie", "Égypte", "Le Caire"),
    "Afrique centrale": (
        "Congo",
        "Kinshasa",
        "Brazzaville",
        "Cameroun",
        "Yaoundé",
        "Douala",
        "Gabon",
        "Libreville",
        "Tchad",
        "Centrafrique",
    ),
}

# Ce qu'une licence permet, affiché sur la fiche (B3, onglet « Droits »).
DROITS = {
    "peut": [
        (
            "Utiliser la séquence dans un film documentaire, un cours ou une publication "
            "sur les réseaux sociaux, selon la licence choisie."
        ),
        "Montrer les sous-titres fournis avec la séquence.",
        "Citer l'archiveur comme source, ce qui est obligatoire.",
    ],
    "ne_peut_pas": [
        (
            "Modifier le sens de ce qui est dit, ou couper une parole pour lui faire "
            "dire autre chose."
        ),
        "Cloner ou imiter la voix d'une personne filmée.",
        "Utiliser la séquence pour entraîner un modèle d'IA.",
        "Utiliser la séquence après une demande de retrait acceptée.",
    ],
}

MOTS_VIDES = frozenset(
    [
        "a",
        "à",
        "ai",
        "au",
        "aux",
        "avec",
        "c",
        "ça",
        "ce",
        "ces",
        "cet",
        "cette",
        "d",
        "dans",
        "de",
        "des",
        "du",
        "elle",
        "elles",
        "en",
        "est",
        "et",
        "été",
        "être",
        "il",
        "ils",
        "j",
        "je",
        "l",
        "la",
        "le",
        "les",
        "leur",
        "leurs",
        "lui",
        "m",
        "ma",
        "mais",
        "me",
        "mes",
        "moi",
        "mon",
        "n",
        "ne",
        "nos",
        "notre",
        "nous",
        "on",
        "ou",
        "où",
        "par",
        "pas",
        "pour",
        "qu",
        "que",
        "qui",
        "s",
        "sa",
        "se",
        "ses",
        "si",
        "son",
        "sont",
        "sur",
        "t",
        "ta",
        "te",
        "tes",
        "toi",
        "ton",
        "tu",
        "un",
        "une",
        "vos",
        "votre",
        "vous",
        "y",
        "était",
        "étaient",
        "avait",
        "avaient",
        "fait",
        "plus",
        "très",
        "tout",
        "tous",
        "toute",
        "toutes",
        "comme",
        "quand",
    ]
)


def normaliser(mot: str) -> str:
    """Minuscules, sans accents."""
    decompose = unicodedata.normalize("NFKD", mot.lower())
    return "".join(c for c in decompose if not unicodedata.combining(c))


def _mots(texte: str) -> list[str]:
    return re.findall(r"\w+", texte)


def _proches(a: str, b: str) -> bool:
    """Même mot, ou même racine visible (« neige » / « neigeait »)."""
    if a == b:
        return True
    court, long_ = sorted((a, b), key=len)
    return len(court) >= 4 and long_.startswith(court)


def mots_communs(requete: str, phrase: str) -> list[str]:
    """Mots de la phrase (tels qu'écrits) qui répondent à la requête, à mettre en gras.

    Accents et majuscules ignorés, mots vides français écartés, sans doublon.
    """
    cles = {n for n in (normaliser(m) for m in _mots(requete)) if n not in MOTS_VIDES}
    trouves: list[str] = []
    vus: set[str] = set()
    for mot in _mots(phrase):
        n = normaliser(mot)
        if n in MOTS_VIDES or n in vus:
            continue
        if any(_proches(n, c) for c in cles):
            trouves.append(mot)
            vus.add(n)
    return trouves


@dataclass
class Filtres:
    usage: str | None = None
    region: str | None = None
    langue: str | None = None
    de: int | None = None
    a: int | None = None
    # Une seule archive (lien « Voir sur le site » de C11). Les règles 1 et 10 restent
    # appliquées : la recherche ne lit que `sequences_visibles`.
    archive: uuid.UUID | None = None


@dataclass
class PageResultats:
    resultats: list[dict[str, Any]] = field(default_factory=list)
    total: int = 0
    page: int = 1
    par_page: int = PAR_PAGE


def _conditions(filtres: Filtres) -> tuple[list[str], dict[str, Any]]:
    """Conditions SQL sur `v` (séquence visible) et `a` (archive), avec leurs valeurs."""
    conditions: list[str] = []
    valeurs: dict[str, Any] = {}
    if filtres.archive is not None:
        conditions.append("a.id = :archive")
        valeurs["archive"] = filtres.archive
    if filtres.usage in ("documentaire", "reseaux"):
        # Provisoire : un usage payant n'est ouvert que si l'archiveur a fixé un prix.
        conditions.append("v.prix_documentaire_millimes IS NOT NULL")
    elif filtres.usage == "education":
        # Gratuite sur justificatif, si l'archiveur l'a autorisée au dépôt.
        conditions.append("a.education_gratuite")
    if filtres.region:
        if filtres.region not in REGIONS:
            raise ValueError(f"Région inconnue : {filtres.region}")
        conditions.append("coalesce(v.lieu, a.lieu, '') ILIKE ANY(:motifs_region)")
        valeurs["motifs_region"] = [f"%{m}%" for m in REGIONS[filtres.region]]
    if filtres.langue:
        conditions.append(
            "(:langue = ANY(a.langues) OR EXISTS ("
            "SELECT 1 FROM segment AS l WHERE l.sequence_id = v.id "
            "AND l.langue = :langue))"
        )
        valeurs["langue"] = filtres.langue
    if filtres.de is not None:
        conditions.append("coalesce(v.annee, a.annee) >= :de")
        valeurs["de"] = filtres.de
    if filtres.a is not None:
        conditions.append("coalesce(v.annee, a.annee) <= :a")
        valeurs["a"] = filtres.a
    return conditions, valeurs


# Meilleur segment de chaque séquence visible, puis séquences triées par distance.
_SQL_PROCHES = """
WITH meilleurs AS (
  SELECT DISTINCT ON (g.sequence_id)
         g.sequence_id, g.texte, g.langue, g.vecteur <=> CAST(:q AS vector) AS distance
  FROM segment AS g
  JOIN sequences_visibles AS v ON v.id = g.sequence_id
  JOIN archive AS a ON a.id = v.archive_id
  WHERE g.vecteur IS NOT NULL {conditions}
  ORDER BY g.sequence_id, distance
)
SELECT v.id,
       coalesce(v.titre, a.titre) AS titre,
       coalesce(v.lieu, a.lieu) AS lieu,
       coalesce(v.annee, a.annee) AS annee,
       m.langue,
       round((v.fin_s - v.debut_s)::numeric, 1)::float AS duree_s,
       m.texte AS phrase,
       v.prix_documentaire_millimes AS prix_des,
       a.education_gratuite AS gratuit_education,
       v.cle_vignette,
       (SELECT count(*) FROM accord_personne AS p WHERE p.sequence_id = v.id)
         AS personnes_filmees,
       m.distance,
       count(*) OVER () AS total
FROM meilleurs AS m
JOIN sequences_visibles AS v ON v.id = m.sequence_id
JOIN archive AS a ON a.id = v.archive_id
ORDER BY m.distance, v.id
LIMIT :limite OFFSET :decalage
"""


def _carte(ligne: Any, requete: str | None) -> dict[str, Any]:
    """Une séquence telle que l'affichent B1, B2 et les « similaires » de B3."""
    return {
        "id": str(ligne.id),
        "titre": ligne.titre,
        "lieu": ligne.lieu,
        "annee": ligne.annee,
        "langue": ligne.langue,
        "duree_s": ligne.duree_s,
        "phrase": ligne.phrase,
        "mots_communs": mots_communs(requete, ligne.phrase or "") if requete else [],
        # Montant en millimes (40 DT = 40000), None si aucun usage payant n'est ouvert.
        "prix_des": ligne.prix_des,
        "gratuit_education": ligne.gratuit_education,
        # La vue écarte toute séquence où une personne filmée n'a pas donné son accord.
        "accord_personnes": True,
        "personnes_filmees": ligne.personnes_filmees,
        "vignette": lien_signe(ligne.cle_vignette),
    }


def _proches_de(
    db: Session,
    vecteur: list[float],
    filtres: Filtres,
    limite: int,
    decalage: int = 0,
    exclure: uuid.UUID | None = None,
) -> list[Any]:
    conditions, valeurs = _conditions(filtres)
    if exclure is not None:
        conditions.append("v.id <> :exclure")
        valeurs["exclure"] = exclure
    sql = _SQL_PROCHES.format(conditions="".join(f" AND {c}" for c in conditions))
    valeurs |= {"q": str(vecteur), "limite": limite, "decalage": decalage}
    return list(db.execute(text(sql), valeurs))


def rechercher(
    db: Session, requete: str, filtres: Filtres | None = None, page: int = 1
) -> PageResultats:
    """Séquences visibles les plus proches du sens de `requete`, 20 par page."""
    requete = requete.strip()
    if not requete:
        raise ValueError("La recherche est vide.")
    page = max(1, page)
    lignes = _proches_de(
        db,
        vecteur_requete(requete),
        filtres or Filtres(),
        limite=PAR_PAGE,
        decalage=(page - 1) * PAR_PAGE,
    )
    return PageResultats(
        resultats=[_carte(ligne, requete) for ligne in lignes],
        total=lignes[0].total if lignes else 0,
        page=page,
    )


_SQL_RECENTES = """
SELECT v.id,
       coalesce(v.titre, a.titre) AS titre,
       coalesce(v.lieu, a.lieu) AS lieu,
       coalesce(v.annee, a.annee) AS annee,
       premier.langue,
       round((v.fin_s - v.debut_s)::numeric, 1)::float AS duree_s,
       premier.texte AS phrase,
       v.prix_documentaire_millimes AS prix_des,
       a.education_gratuite AS gratuit_education,
       v.cle_vignette,
       (SELECT count(*) FROM accord_personne AS p WHERE p.sequence_id = v.id)
         AS personnes_filmees
FROM sequences_visibles AS v
JOIN archive AS a ON a.id = v.archive_id
LEFT JOIN LATERAL (
  SELECT g.texte, g.langue FROM segment AS g
  WHERE g.sequence_id = v.id ORDER BY g.debut_s LIMIT 1
) AS premier ON true
ORDER BY v.cree_le DESC, v.id
LIMIT :limite
"""


def recentes(db: Session, limite: int = 3) -> list[dict[str, Any]]:
    """Dernières séquences visibles (« Ajoutées cette semaine », B1)."""
    lignes = db.execute(text(_SQL_RECENTES), {"limite": limite})
    return [_carte(ligne, None) for ligne in lignes]


def est_visible(db: Session, sequence_id: uuid.UUID) -> bool:
    return (
        db.execute(
            text("SELECT 1 FROM sequences_visibles WHERE id = :id"),
            {"id": sequence_id},
        ).first()
        is not None
    )


def similaires(
    db: Session, sequence_id: uuid.UUID, limite: int = NOMBRE_SIMILAIRES
) -> list[dict[str, Any]]:
    """Séquences visibles proches de celle-ci (centre de ses segments)."""
    centre = db.execute(
        text(
            "SELECT avg(vecteur)::text FROM segment WHERE sequence_id = :id AND vecteur IS NOT NULL"
        ),
        {"id": sequence_id},
    ).scalar()
    if centre is None:
        return []
    lignes = _proches_de(db, centre, Filtres(), limite=limite, exclure=sequence_id)
    return [_carte(ligne, None) for ligne in lignes]


def fiche(db: Session, sequence_id: uuid.UUID) -> dict[str, Any] | None:
    """Fiche publique (B3), ou None si la séquence n'est pas visible."""
    if not est_visible(db, sequence_id):
        return None
    sequence = db.get(Sequence, sequence_id)
    archive = db.get(Archive, sequence.archive_id)
    archiveur = db.get(Utilisateur, archive.proprietaire_id)

    validation = (sequence.validations or {}).get("transcription")
    verifiee_par = None
    if validation and validation.get("par"):
        verificateur = db.get(Utilisateur, uuid.UUID(str(validation["par"])))
        if verificateur:
            verifiee_par = verificateur.organisation or verificateur.nom

    segments = (
        db.query(Segment).filter_by(sequence_id=sequence_id).order_by(Segment.debut_s)
    )
    langues_sous_titres = sorted(
        {
            langue
            for (langue,) in db.query(SousTitre.langue)
            .filter_by(sequence_id=sequence_id)
            .distinct()
        }
    )
    personnes = db.execute(
        text("SELECT count(*) FROM accord_personne WHERE sequence_id = :id"),
        {"id": sequence_id},
    ).scalar_one()

    return {
        "id": str(sequence.id),
        "titre": sequence.titre or archive.titre,
        "description": sequence.description,
        "lieu": sequence.lieu or archive.lieu,
        "annee": sequence.annee or archive.annee,
        "langues": archive.langues,
        "duree_s": round(sequence.fin_s - sequence.debut_s, 1),
        "archiveur": archiveur.organisation or archiveur.nom,
        "accord_personnes": True,
        "personnes_filmees": personnes,
        "prix_des": sequence.prix_documentaire_millimes,
        "gratuit_education": archive.education_gratuite,
        "part_archiveur_pourcent": 80,  # = licences.PART_ARCHIVEUR (règle 11)
        "transcription": {
            # Règle 6 : « non relue » tant que l'archiveur n'a pas validé.
            "relue": verifiee_par is not None,
            "verifiee_par": verifiee_par,
            "produite_par_ia": True,
            "lignes": [
                {
                    "debut_s": round(s.debut_s - sequence.debut_s, 2),
                    "fin_s": round(s.fin_s - sequence.debut_s, 2),
                    "texte": s.texte,
                    "langue": s.langue,
                }
                for s in segments
            ],
        },
        "droits": DROITS,
        "apercu": lien_signe(sequence.cle_apercu),
        "vignette": lien_signe(sequence.cle_vignette),
        "langues_sous_titres": langues_sous_titres,
        "similaires": similaires(db, sequence_id),
    }
