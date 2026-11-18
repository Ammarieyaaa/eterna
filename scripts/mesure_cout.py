"""Mesure 3 (M-03) : coût du traitement d'une heure d'audio (temps et kWh).

Le worker mesure déjà tout (worker/taches.py) :
- une ligne JSON par étape dans ses logs : {"archive_id", "etape", "duree_s"} ;
- une ligne JSON par traitement complet : {"archive_id", "duree_s", "kwh", "emissions_kg_co2eq"} ;
- le rapport CodeCarbon `emissions.csv` dans le volume `mesures` (machine, kWh).

Ce script relit ces mesures et écrit le tableau de docs/mesures.md. Il ne mesure rien
lui-même et n'invente rien : si l'audio ne dure pas une heure, le résultat pour une
heure est une extrapolation linéaire, écrite comme telle.

Exemple, après avoir traité une archive de démo :
    docker compose logs worker --no-log-prefix > worker.log
    docker compose cp worker:/srv/mesures/emissions.csv emissions.csv
    python scripts/mesure_cout.py --logs worker.log --emissions emissions.csv --duree-audio 10:00
(worker.log et emissions.csv restent hors du dépôt : ce sont des fichiers de travail.)
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path

UNE_HEURE_S = 3600


@dataclass
class Traitement:
    """Un appel complet à `preparer_archive` : ses étapes, puis le total."""

    archive_id: str
    etapes: list[tuple[str, float]] = field(default_factory=list)
    duree_s: float = 0.0
    kwh: float | None = None
    emissions_kg: float | None = None


def lignes_json(texte: str) -> list[dict]:
    """Objets JSON des logs, même précédés d'un préfixe (heure, nom du conteneur…)."""
    objets = []
    for ligne in texte.splitlines():
        debut = ligne.find('{"archive_id"')
        if debut < 0:
            continue
        try:
            objets.append(json.loads(ligne[debut:]))
        except json.JSONDecodeError:
            continue
    return objets


def traitements(texte: str) -> list[Traitement]:
    """Regroupe les étapes de chaque archive jusqu'à la ligne du total qui les clôt."""
    en_cours: dict[str, list[tuple[str, float]]] = {}
    termines: list[Traitement] = []
    for objet in lignes_json(texte):
        archive = objet["archive_id"]
        if "etape" in objet:
            en_cours.setdefault(archive, []).append(
                (objet["etape"], float(objet["duree_s"]))
            )
        elif "kwh" in objet:
            termines.append(
                Traitement(
                    archive,
                    en_cours.pop(archive, []),
                    float(objet["duree_s"]),
                    objet.get("kwh"),
                    objet.get("emissions_kg_co2eq"),
                )
            )
    return termines


def choisir(liste: list[Traitement], archive_id: str | None) -> Traitement:
    candidats = [
        t for t in liste if archive_id is None or t.archive_id.startswith(archive_id)
    ]
    if not candidats:
        raise SystemExit(
            "Aucun traitement complet trouvé dans les logs"
            + (f" pour l'archive {archive_id}" if archive_id else "")
            + ". Déposer une archive, attendre la fin de la préparation, puis relire les logs."
        )
    return candidats[-1]  # le plus récent


def lire_emissions(chemin: Path) -> dict[str, str]:
    """Dernière ligne du projet « eterna » du rapport CodeCarbon."""
    with chemin.open(encoding="utf-8") as f:
        lignes = [r for r in csv.DictReader(f) if r.get("project_name") == "eterna"]
    if not lignes:
        raise SystemExit(f"Aucune ligne du projet « eterna » dans {chemin}")
    return lignes[-1]


def duree(texte: str) -> float:
    """« 600 », « 10:00 » ou « 1:00:00 » en secondes."""
    try:
        morceaux = [float(x) for x in texte.split(":")]
    except ValueError as erreur:
        raise argparse.ArgumentTypeError(f"durée illisible : {texte}") from erreur
    secondes = 0.0
    for m in morceaux:
        secondes = secondes * 60 + m
    if secondes <= 0:
        raise argparse.ArgumentTypeError("la durée doit être positive")
    return secondes


def nombre(x: float, decimales: int = 1) -> str:
    return f"{x:.{decimales}f}".replace(".", ",")


def temps(s: float) -> str:
    if s < 60:
        return f"{nombre(s)} s"
    minutes, secondes = divmod(round(s), 60)
    if minutes < 60:
        return f"{minutes} min {secondes:02d} s"
    heures, minutes = divmod(minutes, 60)
    return f"{heures} h {minutes:02d} min"


def rapport(
    t: Traitement, duree_audio_s: float, emissions: dict[str, str] | None, date: str
) -> str:
    facteur = UNE_HEURE_S / duree_audio_s
    exact = abs(facteur - 1) < 0.01
    colonne = (
        "Pour 1 h d'audio"
        if exact
        else f"Pour 1 h d'audio (extrapolation × {nombre(facteur)})"
    )

    lignes = [
        f"Mesure du {date}, archive `{t.archive_id[:8]}…`, {temps(duree_audio_s)} d'audio."
    ]
    if not exact:
        lignes.append(
            f"Les chiffres « pour 1 h » sont une **extrapolation linéaire** de {temps(duree_audio_s)} "
            "mesurées, pas une mesure sur une heure."
        )
    if emissions:
        ram = emissions.get("ram_total_size") or ""
        lignes.append(
            f"Machine : {emissions.get('cpu_model', 'inconnue')} ({emissions.get('cpu_count', '?')} cœurs), "
            f"RAM {nombre(float(ram)) + ' Go' if ram else 'inconnue'}, sans GPU, {emissions.get('os', '')} ; "
            f"CodeCarbon {emissions.get('codecarbon_version', '')} hors ligne, mode « {emissions.get('tracking_mode', '?')} »."
        )
    lignes += ["", f"| Étape | Temps mesuré | {colonne} |", "|---|---|---|"]
    for etape, d in t.etapes:
        lignes.append(f"| `{etape}` | {temps(d)} | {temps(d * facteur)} |")
    lignes.append(
        f"| **Total** (préparation complète) | **{temps(t.duree_s)}** | **{temps(t.duree_s * facteur)}** |"
    )

    kwh = (
        float(emissions["energy_consumed"])
        if emissions and emissions.get("energy_consumed")
        else t.kwh
    )
    co2 = (
        float(emissions["emissions"])
        if emissions and emissions.get("emissions")
        else t.emissions_kg
    )
    lignes += ["", f"| Indicateur | Mesuré | {colonne} |", "|---|---|---|"]
    if kwh is None:
        lignes.append("| Énergie | à mesurer (CodeCarbon absent) | à mesurer |")
    else:
        lignes.append(
            f"| Énergie (kWh) | {kwh:.6f} | {kwh * facteur:.6f} |".replace(".", ",")
        )
    if co2 is not None:
        lignes.append(
            f"| Émissions (kg CO₂e, Tunisie) | {co2:.6f} | {co2 * facteur:.6f} |".replace(
                ".", ","
            )
        )
    return "\n".join(lignes)


def main(argv: list[str] | None = None) -> int:
    # Console Windows : accents, guillemets et « CO₂ » s'affichent sans erreur.
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(
        description="M-03 : temps par étape et kWh d'une préparation, ramenés à 1 h d'audio."
    )
    p.add_argument(
        "--logs",
        type=Path,
        required=True,
        help="logs du worker (« - » pour l'entrée standard)",
    )
    p.add_argument(
        "--duree-audio",
        type=duree,
        required=True,
        help="durée de l'audio traité : 600, 10:00 ou 1:00:00",
    )
    p.add_argument(
        "--emissions", type=Path, help="emissions.csv de CodeCarbon (machine, kWh)"
    )
    p.add_argument(
        "--archive",
        help="identifiant (ou début) de l'archive ; par défaut la plus récente",
    )
    args = p.parse_args(argv)

    texte = (
        sys.stdin.read()
        if str(args.logs) == "-"
        else args.logs.read_text(encoding="utf-8", errors="replace")
    )
    t = choisir(traitements(texte), args.archive)
    emissions = lire_emissions(args.emissions) if args.emissions else None
    print(
        rapport(t, args.duree_audio, emissions, datetime.now(UTC).strftime("%Y-%m-%d"))
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
