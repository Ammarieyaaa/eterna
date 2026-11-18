"""Tests de la mesure M-03 : lecture des logs du worker et extrapolation signalée."""

import argparse
import json
from pathlib import Path

import mesure_cout as m
import pytest

LOGS = "\n".join(
    [
        "17:00:00 Worker abc: eterna: taches.preparer_archive('aaaa') (job)",
        json.dumps({"archive_id": "aaaa-1", "etape": "verification", "duree_s": 1.5}),
        "bruit sans JSON",
        "worker-1  | "
        + json.dumps(
            {"archive_id": "aaaa-1", "etape": "transcription", "duree_s": 90.0}
        ),
        json.dumps(
            {
                "archive_id": "aaaa-1",
                "duree_s": 100.0,
                "kwh": 0.002,
                "emissions_kg_co2eq": 0.001,
            }
        ),
        # Deuxième traitement, d'une autre archive, plus récent.
        json.dumps({"archive_id": "bbbb-2", "etape": "audio", "duree_s": 3.0}),
        json.dumps(
            {
                "archive_id": "bbbb-2",
                "duree_s": 4.0,
                "kwh": 0.0001,
                "emissions_kg_co2eq": 0.00005,
            }
        ),
        # Étape d'un traitement inachevé : ignorée.
        json.dumps({"archive_id": "cccc-3", "etape": "audio", "duree_s": 9.0}),
    ]
)


def test_regroupe_les_etapes_par_traitement_complet():
    liste = m.traitements(LOGS)
    assert [t.archive_id for t in liste] == ["aaaa-1", "bbbb-2"]
    assert liste[0].etapes == [("verification", 1.5), ("transcription", 90.0)]
    assert liste[0].kwh == 0.002


def test_choisit_le_plus_recent_ou_l_archive_demandee():
    liste = m.traitements(LOGS)
    assert m.choisir(liste, None).archive_id == "bbbb-2"
    assert m.choisir(liste, "aaaa").archive_id == "aaaa-1"
    with pytest.raises(SystemExit, match="Aucun traitement complet"):
        m.choisir(liste, "cccc")


def test_duree_audio():
    assert m.duree("600") == 600
    assert m.duree("10:00") == 600
    assert m.duree("1:00:00") == 3600
    with pytest.raises(argparse.ArgumentTypeError):
        m.duree("dix minutes")


def test_extrapolation_ecrite_comme_telle():
    t = m.traitements(LOGS)[0]
    texte = m.rapport(t, 600, None, "2026-11-19")
    assert "extrapolation linéaire" in texte
    assert "extrapolation × 6,0" in texte
    assert "| `transcription` | 1 min 30 s | 9 min 00 s |" in texte
    assert "| Énergie (kWh) | 0,002000 | 0,012000 |" in texte


def test_une_heure_mesuree_sans_extrapolation():
    texte = m.rapport(m.traitements(LOGS)[0], 3600, None, "2026-11-19")
    assert "extrapolation" not in texte


def test_machine_et_kwh_lus_dans_le_rapport_codecarbon(tmp_path: Path):
    csv = tmp_path / "emissions.csv"
    csv.write_text(
        "project_name,energy_consumed,emissions,cpu_model,cpu_count,ram_total_size,os,codecarbon_version,tracking_mode\n"
        "autre,9,9,x,1,1,y,3,machine\n"
        "eterna,0.003,0.0015,Intel i5-1235U,12,9.5,Linux,3.3.2,machine\n",
        encoding="utf-8",
    )
    emissions = m.lire_emissions(csv)
    texte = m.rapport(m.traitements(LOGS)[0], 600, emissions, "2026-11-19")
    assert "Intel i5-1235U (12 cœurs), RAM 9,5 Go" in texte
    assert "| Énergie (kWh) | 0,003000 | 0,018000 |" in texte
