"""Fiche culturelle sourcée (P-15), demandée par un créateur sur une séquence visible.

- Sources : la transcription minutée (T1, T2…), les informations du dépôt (D) et 2 ou 3
  articles de Wikipédia en français (W1…), trouvés avec le lieu, l'année et les mots-clés
  déjà publiés. Règle 5 : seuls ces termes de recherche publics sortent, jamais la
  transcription ni la vidéo ; la rédaction est faite par le modèle local (service « llm »).
- Règle 7 : chaque phrase donne sa source et un passage recopié mot pour mot. Elle est
  rejetée si le passage n'est pas dans la source, si elle contient une année ou un nom
  propre absent de la source, ou si ses mots ne viennent pas de la source. Aucune phrase
  retenue : la fiche est « vide » (« Pas assez de sources »), sans erreur.
- Wikipédia injoignable : on continue avec les sources de l'archive ; si elles ne
  suffisent pas, ou si le modèle est injoignable, la fiche passe « en échec » et le
  créateur peut réessayer.
"""

from __future__ import annotations

import json
import re
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import uuid
from collections.abc import Callable
from dataclasses import asdict, dataclass

from app.core.config import settings
from app.models import Archive, FicheCulturelle, Segment, Sequence
from app.models.base import maintenant_utc
from app.services import journal
from sqlalchemy import select
from sqlalchemy.orm import Session

from pipelines.fiches import ANNEE, ModeleInjoignable, _minutage, generer_llama_cpp

AFFIRMATIONS_MAX = 4
TEXTE_MAX = 280
CITATION_MAX = 220
ARTICLES_MAX = 3
EXTRAIT_MAX = 900  # caractères gardés par article (contexte de 4096 jetons)
TRANSCRIPTION_MAX = 1500
URL_WIKIPEDIA = "https://fr.wikipedia.org/w/api.php"
# Identifiant générique : aucun nom ni adresse de l'équipe ne part avec la requête.
AGENT = "EternaPrototype/0.1 (archives audiovisuelles ; fiche culturelle)"

SCHEMA = {
    "type": "object",
    "properties": {
        "affirmations": {
            "type": "array",
            "maxItems": AFFIRMATIONS_MAX,
            "items": {
                "type": "object",
                "properties": {
                    "texte": {"type": "string", "maxLength": TEXTE_MAX},
                    "source": {"type": "string", "maxLength": 6},
                    "citation": {"type": "string", "maxLength": CITATION_MAX},
                },
                "required": ["texte", "source", "citation"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["affirmations"],
    "additionalProperties": False,
}

CONSIGNE = (
    "Tu es documentaliste. Tu expliques à un réalisateur le contexte culturel d'un "
    "extrait d'archive vidéo, en t'appuyant UNIQUEMENT sur les sources numérotées. "
    f"Écris au plus {AFFIRMATIONS_MAX} phrases courtes en français. Pour chaque phrase, "
    "donne l'identifiant de sa source (D, T1, W1…) et recopie MOT POUR MOT, dans "
    "« citation », un passage de cette source (5 à 20 mots) qui prouve la phrase. "
    "N'ajoute aucun nom, aucune date, aucun fait absent de la source citée. Si les "
    "sources ne disent rien d'utile, renvoie une liste vide. Réponds en JSON."
)

# Exemple sans rapport avec les archives réelles : un petit modèle imite mieux qu'il
# n'obéit à une liste de règles.
EXEMPLE_QUESTION = (
    "Sources :\n"
    "[D] Informations du dépôt : archive « Le port au matin », lieu : Sfax.\n"
    "[T1 0:04] « Les barques rentraient avant le lever du soleil avec le poulpe. »\n"
    "[W1] Wikipédia, « Pêche au poulpe » : La pêche au poulpe se pratique avec des "
    "gargoulettes, des jarres en terre cuite posées au fond de la mer."
)
EXEMPLE_REPONSE = json.dumps(
    {
        "affirmations": [
            {
                "texte": "L'extrait a été filmé à Sfax, sur le port.",
                "source": "D",
                "citation": "archive « Le port au matin », lieu : Sfax",
            },
            {
                "texte": "Un témoin raconte le retour des barques avant le lever du "
                "soleil, chargées de poulpe.",
                "source": "T1",
                "citation": "Les barques rentraient avant le lever du soleil avec le "
                "poulpe",
            },
            {
                "texte": "Le poulpe se pêche avec des gargoulettes, des jarres en terre "
                "cuite posées au fond de la mer.",
                "source": "W1",
                "citation": "des gargoulettes, des jarres en terre cuite posées au fond "
                "de la mer",
            },
        ]
    },
    ensure_ascii=False,
)

# Mots qui cadrent la phrase sans rien affirmer sur le fond : ils n'ont pas à venir de
# la source (« Dans l'extrait, une femme raconte… »).
CADRAGE = {
    "extrait",
    "video",
    "sequence",
    "archive",
    "images",
    "filme",
    "filmee",
    "raconte",
    "racontent",
    "explique",
    "expliquent",
    "evoque",
    "evoquent",
    "decrit",
    "decrivent",
    "montre",
    "montrent",
    "parle",
    "parlent",
    "temoin",
    "temoins",
    "souvient",
    "personne",
    "personnes",
    "femme",
    "homme",
    "hommes",
    "femmes",
    "selon",
    "aussi",
    "egalement",
    "notamment",
    "c'est",
    "cette",
    "comme",
    "ainsi",
    "depuis",
    "pendant",
    "entre",
    "avant",
    "apres",
    "encore",
    "toujours",
    "souvent",
    "plusieurs",
    "leurs",
    "autres",
}
# Mots outils de 4 lettres ou plus : ils ne portent pas le sens de la phrase.
VIDES = {
    "dans",
    "pour",
    "avec",
    "sont",
    "elle",
    "elles",
    "mais",
    "plus",
    "tout",
    "tous",
    "toute",
    "toutes",
    "sans",
    "chez",
    "leur",
    "dont",
    "ceux",
    "cela",
    "ceci",
    "etre",
    "fait",
    "deux",
    "sous",
    "vers",
    "meme",
    "donc",
    "alors",
    "tres",
    "peut",
    "etait",
    "avait",
    "quand",
    "contre",
    "celle",
    "celui",
    "parmi",
    "chaque",
    "autre",
    "quelque",
    "quelques",
    "ainsi",
    "nous",
    "vous",
    "ils",
    "lors",
    "puis",
    "aussi",
    "avoir",
}
NEUTRES = CADRAGE | VIDES


@dataclass(frozen=True)
class Source:
    id: str
    type: str  # "transcription" | "depot" | "wikipedia"
    titre: str
    texte: str
    url: str | None = None
    debut_s: float | None = None
    licence: str | None = None


class WikipediaInjoignable(Exception):
    """Pas de réseau ou réponse illisible : la fiche s'appuie sur l'archive seule."""


Generateur = Callable[[str, str], str]  # (consigne, message) → texte JSON
# (termes, titre pertinent ?) → articles
Chercheur = Callable[[list[str], Callable[[str], bool]], list[Source]]


# --- Sources ------------------------------------------------------------------------


def sources_archive(db: Session, sequence: Sequence, archive: Archive) -> list[Source]:
    lieu = sequence.lieu or archive.lieu
    annee = sequence.annee or archive.annee
    depot = [f"archive « {archive.titre} »"]
    if lieu:
        depot.append(f"lieu : {lieu}")
    if annee:
        depot.append(f"année : {annee}")
    sources = [Source("D", "depot", "Informations du dépôt", ", ".join(depot) + ".")]
    taille = 0
    segments = db.scalars(
        select(Segment)
        .where(Segment.sequence_id == sequence.id)
        .order_by(Segment.debut_s)
    )
    for i, segment in enumerate(segments, start=1):
        texte = segment.texte.strip()
        if not texte:
            continue
        taille += len(texte)
        if taille > TRANSCRIPTION_MAX:
            break
        debut = round(max(0.0, segment.debut_s - sequence.debut_s), 2)
        sources.append(
            Source(
                f"T{i}",
                "transcription",
                f"Transcription, {_minutage(debut)}",
                texte,
                debut_s=debut,
            )
        )
    return sources


def termes_recherche(sequence: Sequence, archive: Archive) -> list[str]:
    """Requêtes Wikipédia, faites seulement de données déjà publiées sur la fiche."""
    lieu = (sequence.lieu or archive.lieu or "").strip()
    mots = [m.strip() for m in (sequence.mots_cles or []) if m.strip()][:3]
    requetes = ([lieu] if lieu else []) + mots
    if lieu:
        requetes += [f"{lieu} {m}" for m in mots[:2]]
    return list(dict.fromkeys(r for r in requetes if r))


def titre_pertinent(contexte: str) -> Callable[[str], bool]:
    """Vrai pour un article dont le titre est dans la séquence elle-même (transcription,
    titre, mots-clés, lieu) : « Ramadan » pour une séquence qui en parle, pas un roman
    trouvé par hasard. Ce filtre tourne en local : rien de la transcription ne sort."""
    racines = {m[:5] for m in _mots(contexte) if len(m) >= 3}

    def pertinent(titre: str) -> bool:
        mots = [
            m
            for m in _mots(re.sub(r"\(.*?\)", " ", titre))
            if len(m) >= 3 and m not in NEUTRES and m not in {"les", "des", "une"}
        ]
        return bool(mots) and all(m[:5] in racines for m in mots)

    return pertinent


def chercher_wikipedia(
    requetes: list[str], pertinent: Callable[[str], bool] = lambda _titre: True
) -> list[Source]:
    """Intros d'articles de Wikipédia en français (licence CC BY-SA 4.0)."""
    articles: dict[str, Source] = {}
    for requete in requetes:
        if len(articles) >= ARTICLES_MAX:
            break
        parametres = urllib.parse.urlencode(
            {
                "action": "query",
                "format": "json",
                "formatversion": "2",
                "generator": "search",
                "gsrsearch": requete,
                "gsrlimit": "3",
                "prop": "extracts|info",
                "inprop": "url",
                "exintro": "1",
                "explaintext": "1",
                "exlimit": "max",
                "redirects": "1",
            }
        )
        demande = urllib.request.Request(
            f"{URL_WIKIPEDIA}?{parametres}", headers={"User-Agent": AGENT}
        )
        try:
            with urllib.request.urlopen(demande, timeout=8) as reponse:
                donnees = json.load(reponse)
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
            raise WikipediaInjoignable(str(e)) from None
        pages = sorted(
            (donnees.get("query") or {}).get("pages") or [],
            key=lambda p: p.get("index", 0),
        )
        for page in pages:
            titre, extrait = page.get("title"), (page.get("extract") or "").strip()
            if not titre or not extrait or titre in articles or not pertinent(titre):
                continue
            if (
                "peut désigner" in extrait[:300]
                or "peut faire référence" in extrait[:300]
            ):
                continue  # page d'homonymie
            articles[titre] = Source(
                f"W{len(articles) + 1}",
                "wikipedia",
                titre,
                extrait[:EXTRAIT_MAX],
                url=page.get("fullurl"),
                licence="CC BY-SA 4.0",
            )
            if len(articles) >= ARTICLES_MAX:
                break
    return list(articles.values())


def message_pour(sources: list[Source]) -> str:
    lignes = ["Sources :"]
    for s in sources:
        if s.type == "depot":
            lignes.append(f"[{s.id}] Informations du dépôt : {s.texte}")
        elif s.type == "transcription":
            lignes.append(f"[{s.id} {_minutage(s.debut_s or 0)}] « {s.texte} »")
        else:
            lignes.append(f"[{s.id}] Wikipédia, « {s.titre} » : {s.texte}")
    return "\n".join(lignes)


# --- Vérification (règle 7) ---------------------------------------------------------


def _sans_accents(texte: str) -> str:
    decompose = unicodedata.normalize("NFKD", texte.casefold())
    return "".join(c for c in decompose if not unicodedata.combining(c))


def _mots(texte: str) -> list[str]:
    return re.findall(r"\w+", _sans_accents(texte))


def _noms_propres(texte: str) -> list[str]:
    """Mots à majuscule qui ne commencent pas une phrase (Tunis, UNESCO, l'Algérie)."""
    noms = []
    for m in re.finditer(r"\w+", texte):
        mot = m.group()
        if not mot[0].isupper() or len(mot) < 3:
            continue
        avant = texte[: m.start()].rstrip()
        if not avant or avant[-1] in '.!?:«"':
            continue  # début de phrase ou de citation
        noms.append(mot)
    return noms


def _citee_dans(citation: list[str], source: Source) -> bool:
    return f" {' '.join(citation)} " in f" {' '.join(_mots(source.texte))} "


def _part(mots: list[str], dans: list[str]) -> float:
    racines = {m[:5] for m in dans}
    return sum(m[:5] in racines for m in mots) / len(mots)


def verifier(affirmation: dict, sources: dict[str, Source]) -> dict | None:
    """L'affirmation, nettoyée, si elle est prouvée par sa source ; sinon None."""
    texte = str(affirmation.get("texte") or "").strip()
    citation = str(affirmation.get("citation") or "").strip().strip("«»\"' ")
    if len(texte) < 20 or len(texte) > TEXTE_MAX:
        return None
    mots_citation = _mots(citation)
    # 1. La citation est recopiée mot pour mot (à la ponctuation et aux accents près).
    # Le petit modèle se trompe parfois de numéro : on garde la source qui contient
    # vraiment le passage, la source annoncée d'abord.
    annoncee = sources.get(str(affirmation.get("source") or "").strip().upper())
    candidates = ([annoncee] if annoncee else []) + [
        s for s in sources.values() if s is not annoncee
    ]
    source = next((s for s in candidates if _citee_dans(mots_citation, s)), None)
    if source is None or len(mots_citation) < (2 if source.type == "depot" else 3):
        return None
    mots_source = _mots(source.texte)
    # 2. Aucune année absente de la source.
    if set(ANNEE.findall(texte)) - set(ANNEE.findall(source.texte)):
        return None
    # 3. Aucun nom propre absent de la source.
    connus = set(mots_source)
    if any(_mots(nom)[0] not in connus for nom in _noms_propres(texte)):
        return None
    # 4. Les mots qui portent le sens (4 lettres ou plus) viennent de la source, et au
    # moins 60 % dans le passage cité : « dédié à sa mère » n'est pas dans « un film
    # réalisé par… ».
    contenu = [m for m in _mots(texte) if len(m) >= 4 and m not in NEUTRES]
    if len(contenu) < 2:
        return None
    if _part(contenu, mots_source) < 0.8 or _part(contenu, mots_citation) < 0.6:
        return None
    return {"texte": texte, "source": source.id, "citation": citation}


def lire_affirmations(texte: str, sources: list[Source]) -> tuple[list[dict], int]:
    """(affirmations retenues, nombre de rejetées). Réponse illisible : aucune."""
    try:
        donnees = json.loads(texte)
    except (TypeError, ValueError):
        return [], 0
    brutes = donnees.get("affirmations") if isinstance(donnees, dict) else None
    if not isinstance(brutes, list):
        return [], 0
    par_id = {s.id: s for s in sources}
    retenues: list[dict] = []
    for brute in brutes[: AFFIRMATIONS_MAX * 2]:
        verifiee = verifier(brute, par_id) if isinstance(brute, dict) else None
        # Deux phrases qui citent le même passage disent la même chose : une seule.
        if verifiee and all(
            verifiee["texte"] != r["texte"]
            and (verifiee["source"], verifiee["citation"])
            != (r["source"], r["citation"])
            for r in retenues
        ):
            retenues.append(verifiee)
    retenues = retenues[:AFFIRMATIONS_MAX]
    return retenues, len(brutes) - len(retenues)


# --- Préparation --------------------------------------------------------------------


def _generer(consigne: str, message: str) -> str:
    return generer_llama_cpp(
        consigne,
        message,
        schema=SCHEMA,
        exemple=(EXEMPLE_QUESTION, EXEMPLE_REPONSE),
        max_tokens=600,
    )


def preparer(
    db: Session,
    fiche_id: uuid.UUID,
    generer: Generateur | None = None,
    chercher: Chercheur | None = None,
) -> str | None:
    """Prépare la fiche et renvoie son statut. Rien n'est validé ici (`db.commit()` par
    l'appelant). Une fiche retirée ou déjà traitée n'est pas touchée."""
    fiche = db.get(FicheCulturelle, fiche_id)
    if fiche is None or fiche.statut != "en_cours":
        return None
    sequence = db.get(Sequence, fiche.sequence_id)
    archive = db.get(Archive, sequence.archive_id)
    generer = generer or _generer
    chercher = chercher or chercher_wikipedia

    sources = sources_archive(db, sequence, archive)
    remarques = []
    wikipedia = True
    contexte = " ".join(
        [s.texte for s in sources]
        + [sequence.titre or "", sequence.description or "", archive.titre or ""]
        + list(sequence.mots_cles or [])
    )
    try:
        sources += chercher(
            termes_recherche(sequence, archive), titre_pertinent(contexte)
        )
    except WikipediaInjoignable:
        wikipedia = False
        remarques.append("Wikipédia n'a pas répondu : sources de l'archive seulement.")

    modele = f"{settings.llm_depot}/{settings.llm_fichier}"
    try:
        reponse = generer(CONSIGNE, message_pour(sources))
    except ModeleInjoignable:
        fiche.statut = "echec"
        fiche.remarque = "Le modèle local ne répond pas. Réessayez dans un instant."
        retenues, rejetees = [], 0
    else:
        retenues, rejetees = lire_affirmations(reponse, sources)
        citees = {a["source"] for a in retenues}
        fiche.affirmations = retenues
        fiche.sources = [
            {k: v for k, v in asdict(s).items() if v is not None and k != "texte"}
            for s in sources
            if s.id in citees
        ]
        fiche.modele = modele
        fiche.prete_le = maintenant_utc()
        if retenues:
            fiche.statut = "prete"
        elif not wikipedia:
            # Une panne de réseau n'est pas une réponse : le créateur peut réessayer
            # (une fiche « vide » est définitive).
            fiche.statut = "echec"
            remarques = [
                "Wikipédia n'a pas répondu et l'archive seule ne suffit pas. "
                "Vérifiez la connexion à internet, puis réessayez."
            ]
        else:
            fiche.statut = "vide"
            remarques.insert(0, "Pas assez de sources pour expliquer cette séquence.")
        fiche.remarque = " ".join(remarques) or None
    db.flush()
    journal.ecrire(
        db,
        acteur="ia",
        action="fiche_culturelle.preparee",
        objet=sequence,
        details={
            "fiche_id": str(fiche.id),
            "statut": fiche.statut,
            "retenues": len(retenues),
            "rejetees": rejetees,
            "wikipedia": wikipedia,
            "articles": sum(s.type == "wikipedia" for s in sources),
            "modele": modele,
            "relue": False,
        },
    )
    return fiche.statut
