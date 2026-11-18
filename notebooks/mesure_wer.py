"""
mesure_wer.py — Calcul du WER (Word Error Rate) pour la transcription en derja.

Ticket : M-01 (issue #66)
Modèles comparés :
  - faster-whisper (variable WHISPER_MODELE, par défaut « large-v3 »)
  - LinTO tunisien : linagora/linto-asr-ar-tn-0.1 (arXiv 2504.02604)

Contrainte éthique n° 5 : aucune archive n'est envoyée à un fournisseur d'IA tiers.
Tout le traitement est local.

Usage :
    python notebooks/mesure_wer.py --aide
    python notebooks/mesure_wer.py --reference ref.txt --hypothese hyp.txt
    python notebooks/mesure_wer.py --tester   # lance les tests unitaires de normalisation
"""

from __future__ import annotations

import argparse
import re
import sys
import time
import unicodedata
from pathlib import Path


# ---------------------------------------------------------------------------
# Normalisation du texte
# ---------------------------------------------------------------------------

def normaliser(texte: str) -> str:
    """Normalise un texte avant le calcul du WER.

    Transformations appliquées :
    - Mise en minuscules.
    - Suppression de la ponctuation et des chiffres.
    - Réduction des espaces multiples.
    - Suppression des diacritiques arabes (tashkeel) pour homogénéiser.

    Args:
        texte: chaîne brute (référence ou hypothèse).

    Returns:
        Chaîne normalisée.
    """
    # Diacritiques arabes (tashkeel) : Unicode catégorie Mn sur plage arabe
    texte = "".join(
        c for c in unicodedata.normalize("NFD", texte)
        if unicodedata.category(c) != "Mn"
        or not ("\u0600" <= c <= "\u06FF")
    )
    # Minuscules
    texte = texte.lower()
    # Suppression ponctuation et chiffres (latins et arabes)
    texte = re.sub(r"[\d\u0660-\u0669\u06F0-\u06F9]", " ", texte)
    texte = re.sub(r"[^\w\s]", " ", texte, flags=re.UNICODE)
    # Espaces multiples
    texte = re.sub(r"\s+", " ", texte).strip()
    return texte


# ---------------------------------------------------------------------------
# Calcul du WER
# ---------------------------------------------------------------------------

def calculer_wer(reference: str, hypothese: str) -> float:
    """Calcule le WER entre une référence et une hypothèse normalisées.

    Utilise la bibliothèque jiwer. Les deux textes sont normalisés avant
    le calcul.

    Args:
        reference: transcription de référence (relue par un humain).
        hypothese: transcription produite par le modèle.

    Returns:
        WER entre 0.0 et 1.0 (ou supérieur à 1.0 en cas d'insertions massives).

    Raises:
        ImportError: si jiwer n'est pas installé.
    """
    try:
        import jiwer
    except ImportError as exc:
        raise ImportError(
            "jiwer est requis : pip install jiwer"
        ) from exc

    ref_norm = normaliser(reference)
    hyp_norm = normaliser(hypothese)
    return jiwer.wer(ref_norm, hyp_norm)


# ---------------------------------------------------------------------------
# Tests unitaires de la normalisation
# ---------------------------------------------------------------------------

def tester_normalisation() -> None:
    """Tests unitaires de la fonction normaliser().

    Vérifie les invariants attendus sur des exemples simples.
    Lève une AssertionError si un test échoue.
    """
    cas = [
        # (entrée, sortie attendue)
        ("Bonjour !", "bonjour"),
        ("مَرحَبًا", "مرحبا"),           # suppression tashkeel
        ("C'est 2024, Tunisie.", "c est tunisie"),
        ("   espaces   multiples   ", "espaces multiples"),
        ("١٢٣ chiffres arabes", "chiffres arabes"),  # chiffres étendus arabes
        ("MAJUSCULES et minuscules", "majuscules et minuscules"),
    ]
    echecs = []
    for entree, attendu in cas:
        resultat = normaliser(entree)
        if resultat != attendu:
            echecs.append(
                f"  ENTRÉE   : {entree!r}\n"
                f"  ATTENDU  : {attendu!r}\n"
                f"  OBTENU   : {resultat!r}"
            )
    if echecs:
        print("ÉCHECS de normalisation :\n" + "\n---\n".join(echecs))
        sys.exit(1)
    print(f"Normalisation : {len(cas)} test(s) réussi(s).")


# ---------------------------------------------------------------------------
# Lecture des fichiers
# ---------------------------------------------------------------------------

def lire_fichier(chemin: Path) -> str:
    """Lit un fichier texte et retourne son contenu.

    Args:
        chemin: chemin vers le fichier.

    Returns:
        Contenu du fichier sous forme de chaîne.

    Raises:
        SystemExit: si le fichier n'existe pas.
    """
    if not chemin.exists():
        print(f"Erreur : le fichier '{chemin}' est introuvable.", file=sys.stderr)
        sys.exit(1)
    return chemin.read_text(encoding="utf-8")


# ---------------------------------------------------------------------------
# Affichage des résultats
# ---------------------------------------------------------------------------

def afficher_resultats(
    modele: str,
    wer: float,
    duree_traitement_s: float | None,
    machine: str,
) -> None:
    """Affiche les résultats dans le terminal.

    Args:
        modele: nom du modèle utilisé.
        wer: valeur du WER calculé.
        duree_traitement_s: durée en secondes, ou None si non mesurée.
        machine: description de la machine.
    """
    duree_str = (
        f"{duree_traitement_s:.1f} s" if duree_traitement_s is not None
        else "à mesurer"
    )
    print(f"\nModèle            : {modele}")
    print(f"WER               : {wer:.4f}  ({wer * 100:.2f} %)")
    print(f"Durée traitement  : {duree_str}")
    print(f"Machine           : {machine}")


# ---------------------------------------------------------------------------
# Point d'entrée
# ---------------------------------------------------------------------------

def construire_analyseur() -> argparse.ArgumentParser:
    """Construit l'analyseur d'arguments en ligne de commande."""
    analyseur = argparse.ArgumentParser(
        prog="mesure_wer.py",
        description=(
            "Mesure le WER de la transcription en derja pour deux modèles :\n"
            "  - faster-whisper (WHISPER_MODELE)\n"
            "  - LinTO tunisien : linagora/linto-asr-ar-tn-0.1\n\n"
            "Les audios et la référence restent HORS du dépôt.\n"
            "Seul ce script et les chiffres agrégés sont commités."
        ),
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    analyseur.add_argument(
        "--aide",
        action="help",
        help="Affiche cette aide.",
    )
    analyseur.add_argument(
        "--reference",
        type=Path,
        metavar="FICHIER",
        help=(
            "Fichier texte contenant la transcription de référence "
            "(relue par deux personnes, hors du dépôt)."
        ),
    )
    analyseur.add_argument(
        "--hypothese",
        type=Path,
        metavar="FICHIER",
        help="Fichier texte contenant la transcription produite par le modèle.",
    )
    analyseur.add_argument(
        "--modele",
        default="faster-whisper",
        metavar="NOM",
        help=(
            "Nom du modèle à étiqueter dans les résultats "
            "(par défaut : « faster-whisper »)."
        ),
    )
    analyseur.add_argument(
        "--machine",
        default="à renseigner",
        metavar="DESCRIPTION",
        help="Description de la machine utilisée pour le traitement.",
    )
    analyseur.add_argument(
        "--tester",
        action="store_true",
        help="Lance les tests unitaires de la normalisation du texte.",
    )
    return analyseur


def main() -> None:
    """Point d'entrée principal."""
    analyseur = construire_analyseur()

    # Pas d'arguments → aide
    if len(sys.argv) == 1:
        analyseur.print_help()
        sys.exit(0)

    args = analyseur.parse_args()

    if args.tester:
        tester_normalisation()
        return

    if args.reference is None or args.hypothese is None:
        print(
            "Erreur : --reference et --hypothese sont requis pour calculer le WER.",
            file=sys.stderr,
        )
        analyseur.print_usage(sys.stderr)
        sys.exit(1)

    reference = lire_fichier(args.reference)
    hypothese = lire_fichier(args.hypothese)

    debut = time.perf_counter()
    wer = calculer_wer(reference, hypothese)
    duree = time.perf_counter() - debut

    afficher_resultats(
        modele=args.modele,
        wer=wer,
        duree_traitement_s=duree,
        machine=args.machine,
    )


if __name__ == "__main__":
    main()
