"""Découpage d'une archive en séquences, aperçus filigranés et vignettes.

- ``decouper()`` est une fonction pure : séquences de 20 s à 5 min, coupées de préférence
  à chaque changement de sujet ; au-delà de 5 min sans changement de sujet, sur la plus
  longue pause (> 1,2 s), puis un changement de plan. Jamais au milieu d'une phrase, et
  chaque coupure porte une raison en français que l'archiveur peut contester (C5).
- ``changements_de_sujet()`` (fonction pure) repère où le sens de la parole change, à
  partir des vecteurs des phrases transcrites (même modèle local que la recherche, règle 5).
- ``detecter_plans()`` (PySceneDetect) est à part pour garder ``decouper()`` testable.
- Règle 2 : l'original n'est jamais modifié. Il n'est lu que par ffmpeg ; aperçus et
  vignettes sont des dérivés écrits ailleurs (bucket ``derives``), et l'empreinte
  SHA-256 de l'original est vérifiée avant et après le traitement.
"""

from __future__ import annotations

import hashlib
import os
import subprocess
import tempfile
import uuid
from collections.abc import Callable
from collections.abc import Sequence as SuiteDe
from dataclasses import dataclass, field
from pathlib import Path

from app.core.config import settings
from app.models import Archive, Segment, Sequence, TachePreparation
from app.services import journal
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

ETAPE = "decoupage"

DUREE_MIN_S = 20.0
# Jusqu'à 5 minutes : une scène entière (un témoignage, une danse) reste d'un seul tenant.
DUREE_MAX_S = 300.0
# Une pause plus longue que ce seuil est une bonne place pour couper.
SEUIL_PAUSE_S = 1.2

TEXTE_FILIGRANE = "Aperçu Eterna, basse qualité"
HAUTEUR_APERCU = 480
DEBIT_VIDEO_APERCU = "1000k"

# Changement de sujet : on compare le sens des phrases avant et après chaque silence
# entre deux phrases, sur une fenêtre de quelques phrases de chaque côté.
FENETRE_SUJET = 3
# Il faut assez de parole pour comparer (une fenêtre pleine de chaque côté, sur au
# moins trois écarts) ; en dessous, pauses et plans suffisent.
PHRASES_MIN_SUJET = 2 * FENETRE_SUJET + 2
# Un écart est un changement de sujet s'il forme un creux profond : la ressemblance
# remonte nettement des deux côtés (méthode TextTiling). Profondeur = remontée à gauche
# + remontée à droite, sur des vecteurs centrés (cosinus de -1 à 1). Mesuré avec le
# modèle E5 sur un témoignage en trois sujets : vrais changements 0,56 et 1,15, autres
# creux sous 0,1.
PROFONDEUR_MIN_SUJET = 0.4

RAISON_FIN = "fin de l'archive"
RAISON_DUREE_MAX = "durée maximale atteinte"


@dataclass(frozen=True)
class SegmentParole:
    """Passage transcrit (sortie de P-02). ``id`` : ligne `Segment` en base, s'il y en a une."""

    debut_s: float
    fin_s: float
    texte: str = ""
    id: uuid.UUID | None = None


@dataclass(frozen=True)
class ChangementSujet:
    """Entre deux phrases, de ``debut_s`` (fin de l'une) à ``fin_s`` (début de l'autre).

    ``ressemblance`` : cosinus entre le sens avant et après ; plus elle est basse, plus
    le sujet change.
    """

    debut_s: float
    fin_s: float
    ressemblance: float


@dataclass
class SequenceProposee:
    """Séquence proposée par ``decouper()`` ; ``raison_coupure`` explique sa fin."""

    debut_s: float
    fin_s: float
    raison_coupure: str
    segments: list[SegmentParole] = field(default_factory=list)

    @property
    def duree_s(self) -> float:
        return self.fin_s - self.debut_s


# ---------------------------------------------------------------------------
# Découpage (fonction pure)
# ---------------------------------------------------------------------------


def formater_timecode(secondes: float) -> str:
    """« 00:42 », ou « 1:02:05 » au-delà d'une heure."""
    s = int(secondes)
    h, reste = divmod(s, 3600)
    m, sec = divmod(reste, 60)
    return f"{h}:{m:02d}:{sec:02d}" if h else f"{m:02d}:{sec:02d}"


def _secondes_fr(valeur: float) -> str:
    """« 2,1 » : une décimale, virgule française."""
    return f"{valeur:.1f}".replace(".", ",")


def _intervalles_libres(
    segments: list[SegmentParole], duree_totale: float
) -> list[tuple[float, float]]:
    """Moments où personne ne parle : on peut y couper sans couper une phrase.

    Un intervalle de longueur nulle (deux phrases qui se touchent) reste une coupe possible.
    """
    libres: list[tuple[float, float]] = []
    curseur = 0.0
    for seg in segments:
        if seg.debut_s >= curseur:
            libres.append((curseur, seg.debut_s))
        curseur = max(curseur, seg.fin_s)
    if duree_totale >= curseur:
        libres.append((curseur, duree_totale))
    return libres


def _moyenne(vecteurs: SuiteDe[SuiteDe[float]]) -> list[float]:
    n = len(vecteurs)
    return [sum(v[i] for v in vecteurs) / n for i in range(len(vecteurs[0]))]


def _cosinus(a: SuiteDe[float], b: SuiteDe[float]) -> float:
    produit = sum(x * y for x, y in zip(a, b, strict=True))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    return produit / (na * nb) if na and nb else 1.0


def changements_de_sujet(
    segments: SuiteDe[SegmentParole],
    vecteurs: SuiteDe[SuiteDe[float]],
) -> list[ChangementSujet]:
    """Où le sens de la parole change nettement (fonction pure).

    ``vecteurs[i]`` est le vecteur du texte de ``segments[i]`` (même ordre).
    Pour chaque écart entre deux phrases qui se suivent, on compare la moyenne des
    ``FENETRE_SUJET`` phrases d'avant à celle des phrases d'après (vecteurs centrés sur
    la moyenne de l'archive). Un écart est retenu s'il forme un creux d'au moins
    ``PROFONDEUR_MIN_SUJET`` (la ressemblance remonte nettement des deux côtés).
    Peu de parole (moins de ``PHRASES_MIN_SUJET`` phrases) : aucun changement repéré.
    """
    if len(segments) != len(vecteurs):
        raise ValueError("Il faut un vecteur par phrase.")
    paires = sorted(zip(segments, vecteurs, strict=True), key=lambda p: p[0].debut_s)
    if len(paires) < PHRASES_MIN_SUJET:
        return []

    # Toutes les phrases d'un témoignage se ressemblent (même voix, même style) : on retire
    # la moyenne de l'archive pour ne comparer que ce qui les distingue, le sujet.
    centre = _moyenne([v for _, v in paires])
    centres = [[x - c for x, c in zip(v, centre, strict=True)] for _, v in paires]

    ecarts: list[ChangementSujet] = []
    # Bords exclus : une fenêtre d'une seule phrase donne des écarts trompeurs.
    for i in range(FENETRE_SUJET, len(paires) - FENETRE_SUJET + 1):
        avant = centres[i - FENETRE_SUJET : i]
        apres = centres[i : i + FENETRE_SUJET]
        fin_avant = max(seg.fin_s for seg, _ in paires[:i])
        debut_apres = paires[i][0].debut_s
        if debut_apres < fin_avant:
            continue  # deux phrases qui se chevauchent : pas de coupe possible ici
        ecarts.append(
            ChangementSujet(
                debut_s=fin_avant,
                fin_s=debut_apres,
                ressemblance=_cosinus(_moyenne(avant), _moyenne(apres)),
            )
        )
    if len(ecarts) < 3:
        return []

    valeurs = [e.ressemblance for e in ecarts]
    retenus = []
    for i, v in enumerate(valeurs):
        # Un creux : plus bas que ses deux voisins.
        if not (
            0 < i < len(valeurs) - 1 and v <= valeurs[i - 1] and v < valeurs[i + 1]
        ):
            continue
        if _profondeur(valeurs, i) >= PROFONDEUR_MIN_SUJET:
            retenus.append(ecarts[i])
    return retenus


def _profondeur(valeurs: list[float], i: int) -> float:
    """Remontée à gauche + remontée à droite depuis le creux ``i`` (jusqu'au sommet)."""
    gauche = i
    while gauche > 0 and valeurs[gauche - 1] >= valeurs[gauche]:
        gauche -= 1
    droite = i
    while droite < len(valeurs) - 1 and valeurs[droite + 1] >= valeurs[droite]:
        droite += 1
    return (valeurs[gauche] - valeurs[i]) + (valeurs[droite] - valeurs[i])


def _choisir_coupe(
    debut: float,
    libres: list[tuple[float, float]],
    plans: list[float],
    duree_totale: float,
    sujets: SuiteDe[ChangementSujet] = (),
    *,
    obligatoire: bool = True,
) -> tuple[float, str] | None:
    """Où couper la séquence qui commence à ``debut``, et pourquoi.

    La coupe tombe dans [debut + 20 s, debut + 5 min] et laisse au moins 20 s derrière elle,
    pour que la séquence suivante respecte aussi les bornes.
    Un changement de sujet est toujours une raison de couper. Le reste (la plus longue
    pause > 1,2 s, puis un changement de plan, puis la dernière fin de phrase possible,
    « durée maximale atteinte ») ne sert que si la coupe est ``obligatoire`` : il reste
    plus de 5 min. Sinon, sans changement de sujet, ``None`` : la scène reste entière.
    """
    bas = debut + DUREE_MIN_S
    haut = min(debut + DUREE_MAX_S, duree_totale - DUREE_MIN_S)

    # 0. Changement de sujet : dans le silence entre les deux phrases, sur un plan s'il y en a un.
    candidats = [
        (max(c.debut_s, bas), min(c.fin_s, haut), c)
        for c in sujets
        if max(c.debut_s, bas) <= min(c.fin_s, haut)
    ]
    if candidats:
        # Le premier : chaque changement de sujet devient une coupe, dans l'ordre.
        a, b, c = min(candidats, key=lambda x: x[0])
        plans_dedans = [p for p in plans if a <= p <= b]
        coupe = plans_dedans[0] if plans_dedans else (a + b) / 2
        return coupe, f"changement de sujet à {formater_timecode(coupe)}"
    if not obligatoire:
        return None

    # Partie de chaque intervalle libre qui tombe dans la fenêtre [bas, haut].
    fenetres = [(max(a, bas), min(b, haut), b - a) for a, b in libres]
    fenetres = [(a, b, longueur) for a, b, longueur in fenetres if a <= b]

    # 1. Pause : on coupe au milieu du silence, ou sur le changement de plan le plus proche
    # de ce milieu (sans parole, la « pause » couvre toute la fenêtre : on évite ainsi
    # une série de séquences de 20 s).
    pauses = [f for f in fenetres if f[2] > SEUIL_PAUSE_S]
    if pauses:
        a, b, longueur = max(pauses, key=lambda f: (f[2], f[0]))
        milieu = (a + b) / 2
        plans_dedans = [p for p in plans if a <= p <= b]
        coupe = (
            min(plans_dedans, key=lambda p: abs(p - milieu)) if plans_dedans else milieu
        )
        return coupe, f"pause de {_secondes_fr(longueur)} s"

    # 2. Changement de plan entre deux phrases.
    for p in plans:
        if any(a <= p <= b for a, b, _ in fenetres):
            return p, f"changement de plan à {formater_timecode(p)}"

    # 3. Aucune pause ni plan : la dernière fin de phrase avant la limite.
    if fenetres:
        return max(b for _, b, _ in fenetres), RAISON_DUREE_MAX

    # Cas extrême : une seule phrase de plus de 40 s couvre toute la fenêtre.
    # On ne coupe jamais une phrase : on attend sa fin, quitte à dépasser 5 min.
    apres = [a for a, _ in libres if a > haut]
    return (min(apres) if apres else duree_totale), RAISON_DUREE_MAX


def decouper(
    segments: SuiteDe[SegmentParole],
    coupes_visuelles: SuiteDe[float],
    duree_totale: float,
    sujets: SuiteDe[ChangementSujet] = (),
) -> list[SequenceProposee]:
    """Découpe une archive en séquences de 20 s à 5 min.

    - ``segments`` : passages transcrits (P-02) ; aucune coupure ne tombe à l'intérieur.
    - ``coupes_visuelles`` : instants des changements de plan, en secondes.
    - ``duree_totale`` : durée de l'archive, en secondes.
    - ``sujets`` : changements de sujet (``changements_de_sujet()``), coupes préférées.

    Les séquences se suivent sans trou ni chevauchement, de 0 à la fin de l'archive.
    Seule la dernière peut faire moins de 20 s, quand l'archive elle-même est plus courte.
    """
    segs = sorted(segments, key=lambda s: (s.debut_s, s.fin_s))
    if segs:
        duree_totale = max(duree_totale, segs[-1].fin_s)
    if duree_totale <= 0:
        return []

    libres = _intervalles_libres(segs, duree_totale)
    plans = sorted(p for p in coupes_visuelles if 0 < p < duree_totale)

    bornes: list[tuple[float, float, str]] = []
    debut = 0.0
    # Il faut de la place pour deux séquences d'au moins 20 s.
    while duree_totale - debut >= 2 * DUREE_MIN_S:
        choix = _choisir_coupe(
            debut,
            libres,
            plans,
            duree_totale,
            sujets,
            obligatoire=duree_totale - debut > DUREE_MAX_S,
        )
        if choix is None:
            break
        coupe, raison = choix
        coupe = round(coupe, 2)
        if coupe <= debut or coupe >= duree_totale:
            break
        bornes.append((debut, coupe, raison))
        debut = coupe
    bornes.append((debut, round(duree_totale, 2), RAISON_FIN))

    sequences = [SequenceProposee(round(d, 2), f, r) for d, f, r in bornes]
    # Chaque phrase tient dans une seule séquence : on la range selon son milieu.
    for seg in segs:
        milieu = (seg.debut_s + seg.fin_s) / 2
        cible = next(
            (s for s in sequences if s.debut_s <= milieu < s.fin_s), sequences[-1]
        )
        cible.segments.append(seg)
    return sequences


# ---------------------------------------------------------------------------
# Détection des plans (PySceneDetect)
# ---------------------------------------------------------------------------


def detecter_plans(chemin_video: str) -> list[float]:
    """Instants des changements de plan (ContentDetector), en secondes. Lecture seule."""
    from scenedetect import (  # import tardif : lourd, inutile aux tests
        ContentDetector,
        SceneManager,
        open_video,
    )

    video = open_video(chemin_video)
    gestionnaire = SceneManager()
    gestionnaire.add_detector(ContentDetector())
    gestionnaire.detect_scenes(video)
    scenes = gestionnaire.get_scene_list()
    # Le début de chaque scène, sauf la première (0 s), est un changement de plan.
    return [round(debut.get_seconds(), 2) for debut, _ in scenes[1:]]


# ---------------------------------------------------------------------------
# Aperçu filigrané et vignette (ffmpeg)
# ---------------------------------------------------------------------------


def _filtre_hauteur_max() -> str:
    # Jamais au-dessus de 480 lignes, sans agrandir une source plus petite ; largeur paire.
    return f"scale=-2:min({HAUTEUR_APERCU}\\,ih)"


def filtre_apercu() -> str:
    """Filtre ffmpeg : réduction à 480p puis filigrane « Aperçu Eterna, basse qualité »."""
    # Les apostrophes protègent la virgule du texte, qui séparerait sinon deux filtres.
    filigrane = (
        f"drawtext=text='{TEXTE_FILIGRANE}'"
        ":fontcolor=white@0.8:fontsize=h/18"
        ":box=1:boxcolor=black@0.4:boxborderw=8"
        ":x=(w-text_w)/2:y=h-text_h-h/12"
    )
    return f"{_filtre_hauteur_max()},{filigrane}"


def _ffmpeg(arguments: list[str]) -> None:
    resultat = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", *arguments],
        capture_output=True,
        text=True,
    )
    if resultat.returncode != 0:
        raise RuntimeError(f"ffmpeg a échoué : {resultat.stderr.strip()[-500:]}")


def creer_apercu(
    chemin_original: str,
    debut_s: float,
    fin_s: float,
    dossier_sortie: str,
    prefixe: str = "sequence",
) -> tuple[str, str]:
    """Écrit dans ``dossier_sortie`` l'aperçu filigrané (480p, ≈ 1 Mb/s) et la vignette.

    Règle 2 : l'original n'est qu'une entrée de ffmpeg (``-i``), jamais une sortie.
    Renvoie ``(chemin_apercu, chemin_vignette)``.
    """
    duree = fin_s - debut_s
    chemin_apercu = str(Path(dossier_sortie) / f"{prefixe}_apercu.mp4")
    chemin_vignette = str(Path(dossier_sortie) / f"{prefixe}_vignette.jpg")
    if Path(chemin_original).resolve() in {
        Path(chemin_apercu).resolve(),
        Path(chemin_vignette).resolve(),
    }:
        raise ValueError("Un dérivé ne peut pas remplacer l'original (règle 2).")

    _ffmpeg([
        "-y",
        "-ss", f"{debut_s:.3f}",
        "-protocol_whitelist", "file",
        "-i", chemin_original,
        "-t", f"{duree:.3f}",
        "-vf", filtre_apercu(),
        "-c:v", "libx264", "-preset", "veryfast",
        "-b:v", DEBIT_VIDEO_APERCU, "-maxrate", DEBIT_VIDEO_APERCU, "-bufsize", "2000k",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "96k",
        "-movflags", "+faststart",
        chemin_apercu,
    ])  # fmt: skip

    # Vignette : l'image au milieu de la séquence.
    _ffmpeg([
        "-y",
        "-ss", f"{debut_s + duree / 2:.3f}",
        "-protocol_whitelist", "file",
        "-i", chemin_original,
        "-frames:v", "1",
        "-vf", _filtre_hauteur_max(),
        "-q:v", "3",
        chemin_vignette,
    ])  # fmt: skip
    return chemin_apercu, chemin_vignette


# ---------------------------------------------------------------------------
# Envoi dans le bucket des dérivés
# ---------------------------------------------------------------------------

Envoyeur = Callable[[str, str, str], None]
Vectoriseur = Callable[[list[str]], list[list[float]]]


def vectoriser_phrases(textes: list[str]) -> list[list[float]]:
    """Vecteurs des phrases, avec le modèle local de la recherche (règle 5)."""
    from app.services.embeddings import vecteurs_passages

    return vecteurs_passages(textes)


def sujets_de(
    segments: SuiteDe[SegmentParole], vectoriseur: Vectoriseur
) -> tuple[list[ChangementSujet], str | None]:
    """Changements de sujet, ou aucun si le modèle manque : le découpage continue alors
    avec les pauses et les plans, et le message dit pourquoi (pas d'échec de la tâche)."""
    if len(segments) < PHRASES_MIN_SUJET:
        return [], None
    try:
        vecteurs = vectoriseur([s.texte or "" for s in segments])
        return changements_de_sujet(segments, vecteurs), None
    except Exception as erreur:  # le sens est un plus, pas une condition
        return [], f"changements de sujet non repérés ({type(erreur).__name__})"


def cle_derive(archive_id: uuid.UUID, numero: int, nom: str) -> str:
    """Clé dans le bucket ``derives`` : ``<archive>/sequences/0001/apercu.mp4``."""
    return f"{archive_id}/sequences/{numero:04d}/{nom}"


def envoyer_derive(chemin_local: str, cle: str, type_contenu: str) -> None:
    """Envoie un fichier dans le bucket ``derives`` (MinIO, réseau local)."""
    import boto3  # import tardif : inutile aux tests

    client = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint or None,
        aws_access_key_id=os.environ.get("AWS_ACCESS_KEY_ID")
        or os.environ.get("MINIO_ROOT_USER"),
        aws_secret_access_key=os.environ.get("AWS_SECRET_ACCESS_KEY")
        or os.environ.get("MINIO_ROOT_PASSWORD"),
        region_name="us-east-1",
    )
    client.upload_file(
        chemin_local,
        settings.s3_bucket_derives,
        cle,
        ExtraArgs={"ContentType": type_contenu},
    )


# ---------------------------------------------------------------------------
# Tâche du pipeline
# ---------------------------------------------------------------------------


def empreinte_sha256(chemin: str) -> str:
    h = hashlib.sha256()
    with open(chemin, "rb") as fichier:
        for bloc in iter(lambda: fichier.read(1 << 20), b""):
            h.update(bloc)
    return h.hexdigest()


def _tache(db: Session, archive_id: uuid.UUID) -> TachePreparation:
    tache = (
        db.query(TachePreparation)
        .filter_by(archive_id=archive_id, etape=ETAPE)
        .one_or_none()
    )
    if tache is None:
        tache = TachePreparation(archive_id=archive_id, etape=ETAPE)
        db.add(tache)
    return tache


def decouper_archive(
    db: Session,
    archive_id: uuid.UUID,
    chemin_video: str,
    *,
    envoyer: Envoyeur = envoyer_derive,
    detecteur: Callable[[str], list[float]] = detecter_plans,
    vectoriseur: Vectoriseur = vectoriser_phrases,
) -> int:
    """Tâche du pipeline : séquences « brouillon », segments rattachés, aperçus, vignettes.

    ``chemin_video`` est une copie locale de l'original, lue seulement.
    Renvoie le nombre de séquences. En cas d'échec, rien n'est créé en base, la tâche
    passe « echouee » avec un message en français et l'erreur est relancée pour RQ.
    """
    archive = db.get(Archive, archive_id)
    if archive is None:
        raise ValueError(f"Archive introuvable : {archive_id}")

    tache = _tache(db, archive_id)
    tache.statut, tache.progression, tache.message = "en_cours", 0, None
    db.commit()

    try:
        deja = db.scalar(
            select(func.count())
            .select_from(Sequence)
            .where(Sequence.archive_id == archive_id)
        )
        if deja:
            raise ValueError(
                "Cette archive est déjà découpée : ses séquences ne sont pas remplacées."
            )

        # Règle 2 : l'original doit être celui déposé, et le rester.
        empreinte_avant = empreinte_sha256(chemin_video)
        if archive.empreinte_sha256 and empreinte_avant != archive.empreinte_sha256:
            raise RuntimeError(
                "Le fichier fourni ne correspond pas à l'empreinte de l'original."
            )

        lignes = db.scalars(
            select(Segment)
            .where(Segment.archive_id == archive_id, Segment.sequence_id.is_(None))
            .order_by(Segment.debut_s)
        ).all()
        segments = [
            SegmentParole(debut_s=s.debut_s, fin_s=s.fin_s, texte=s.texte, id=s.id)
            for s in lignes
        ]
        duree_totale = archive.duree_s or (segments[-1].fin_s if segments else 0.0)
        if duree_totale <= 0:
            raise ValueError("Durée de l'archive inconnue : découpage impossible.")

        coupes_visuelles = detecteur(chemin_video)
        sujets, avertissement = sujets_de(segments, vectoriseur)
        propositions = decouper(segments, coupes_visuelles, duree_totale, sujets)

        with tempfile.TemporaryDirectory(prefix="eterna-decoupage-") as dossier:
            for numero, proposition in enumerate(propositions, start=1):
                sequence = Sequence(
                    archive_id=archive_id,
                    numero=numero,
                    debut_s=proposition.debut_s,
                    fin_s=proposition.fin_s,
                    raison_coupure=proposition.raison_coupure,
                    statut="brouillon",
                )
                db.add(sequence)
                db.flush()

                ids = [s.id for s in proposition.segments if s.id is not None]
                if ids:
                    db.execute(
                        update(Segment)
                        .where(Segment.id.in_(ids))
                        .values(sequence_id=sequence.id)
                    )

                apercu, vignette = creer_apercu(
                    chemin_video,
                    proposition.debut_s,
                    proposition.fin_s,
                    dossier,
                    prefixe=f"{numero:04d}",
                )
                sequence.cle_apercu = cle_derive(archive_id, numero, "apercu.mp4")
                sequence.cle_vignette = cle_derive(archive_id, numero, "vignette.jpg")
                envoyer(apercu, sequence.cle_apercu, "video/mp4")
                envoyer(vignette, sequence.cle_vignette, "image/jpeg")

        if empreinte_sha256(chemin_video) != empreinte_avant:
            raise RuntimeError("L'original a changé pendant le découpage (règle 2).")

        tache.statut, tache.progression = "terminee", 100
        tache.message = (
            f"{len(propositions)} séquences proposées, à vérifier par l'archiveur."
            + (f" ({avertissement})" if avertissement else "")
        )
        journal.ecrire(
            db,
            acteur="ia",
            action="decoupage",
            objet=archive,
            details={
                "sequences": len(propositions),
                "changements_de_plan": len(coupes_visuelles),
                "changements_de_sujet": len(sujets),
                "duree_s": duree_totale,
                "produit_par_ia": True,
            },
        )
        db.commit()
    except Exception as erreur:
        db.rollback()
        tache = _tache(db, archive_id)
        tache.statut = "echouee"
        tache.message = f"Le découpage a échoué : {erreur}"
        db.commit()
        raise
    return len(propositions)
