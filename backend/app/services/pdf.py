"""Génération PDF : attestation de licence et facture (reportlab).

Les documents sont produits en mémoire et renvoyés directement dans la réponse HTTP.
Aucun fichier temporaire n'est écrit sur disque (sauf si MinIO est utilisé).
"""

from __future__ import annotations

import io
from datetime import UTC, datetime
from typing import Any
from xml.sax.saxutils import escape

# reportlab est optionnel : si absent, les routes PDF renvoient 503.
try:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import cm
    from reportlab.platypus import (
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    REPORTLAB_DISPONIBLE = True
except ImportError:  # pragma: no cover
    REPORTLAB_DISPONIBLE = False


def _entete(elements: list, titre: str, sous_titre: str) -> None:
    """Ajoute un en-tête commun aux documents Eterna."""
    if not REPORTLAB_DISPONIBLE:
        return
    styles = getSampleStyleSheet()
    elements.append(
        Paragraph("Eterna, plateforme d'archives audiovisuelles", styles["Normal"])
    )
    elements.append(Spacer(1, 0.3 * cm))
    elements.append(Paragraph(titre, styles["Title"]))
    elements.append(Paragraph(sous_titre, styles["Normal"]))
    elements.append(Spacer(1, 0.5 * cm))


def _tableau(elements: list, donnees: list[list[str]]) -> None:
    """Ajoute un tableau simple à deux colonnes (libellé / valeur)."""
    if not REPORTLAB_DISPONIBLE:
        return
    tableau = Table(donnees, colWidths=[7 * cm, 10 * cm])
    tableau.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("ROWBACKGROUNDS", (0, 0), (-1, -1), ["#F5F5F5", "#FFFFFF"]),
                ("GRID", (0, 0), (-1, -1), 0.3, "#CCCCCC"),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    elements.append(tableau)


def _millimes_en_dt(millimes: int) -> str:
    """Formate un montant en millimes sous la forme « 90,000 DT »."""
    dt = millimes / 1000
    return f"{dt:,.3f} DT".replace(",", "\u202f")  # espace fine comme séparateur


def generer_attestation(
    *,
    numero_licence: str,
    usage: str,
    territoire: str,
    debut: datetime,
    fin: datetime | None,
    prix_millimes: int,
    part_archiveur_millimes: int,
    part_eterna_millimes: int,
    sequence_titre: str | None,
    createur_nom: str,
) -> bytes:
    """Génère l'attestation de licence en PDF et renvoie les octets."""
    if not REPORTLAB_DISPONIBLE:
        raise RuntimeError(
            "reportlab n'est pas installé. Ajoutez-le aux dépendances pour générer des PDF."
        )

    tampon = io.BytesIO()
    doc = SimpleDocTemplate(tampon, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm)
    elements: list[Any] = []

    _entete(elements, "Attestation de licence", f"N° {numero_licence}")

    donnees = [
        ["Numéro", numero_licence],
        ["Bénéficiaire", createur_nom],
        ["Séquence", sequence_titre or "(sans titre)"],
        ["Usage", usage],
        ["Territoire", territoire],
        ["Début", debut.astimezone(UTC).strftime("%d/%m/%Y")],
        ["Fin", fin.astimezone(UTC).strftime("%d/%m/%Y") if fin else "Sans limite"],
        ["Montant total", _millimes_en_dt(prix_millimes)],
        ["Part archiveur (70 %)", _millimes_en_dt(part_archiveur_millimes)],
        ["Part Eterna (30 %)", _millimes_en_dt(part_eterna_millimes)],
        ["Paiement", "Simulé (démo du prototype Eterna)"],
    ]
    _tableau(elements, donnees)

    styles = getSampleStyleSheet()
    elements.append(Spacer(1, 0.5 * cm))
    elements.append(
        Paragraph(
            "Ce document atteste que la licence ci-dessus a été accordée conformément "
            "aux conditions générales d'utilisation d'Eterna. La commission (30 %) "
            "est visible des deux parties (règle éthique 11).",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 0.3 * cm))
    elements.append(
        Paragraph(
            f"Généré le {datetime.now(UTC).strftime('%d/%m/%Y à %H:%M UTC')}",
            styles["Normal"],
        )
    )

    doc.build(elements)
    return tampon.getvalue()


def generer_facture(
    *,
    numero_facture: str,
    numero_licence: str,
    moyen: str,
    montant_millimes: int,
    part_archiveur_millimes: int,
    part_eterna_millimes: int,
    createur_nom: str,
    emise_le: datetime,
) -> bytes:
    """Génère la facture en PDF et renvoie les octets."""
    if not REPORTLAB_DISPONIBLE:
        raise RuntimeError(
            "reportlab n'est pas installé. Ajoutez-le aux dépendances pour générer des PDF."
        )

    tampon = io.BytesIO()
    doc = SimpleDocTemplate(tampon, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm)
    elements: list[Any] = []

    _entete(elements, "Facture", f"N° {numero_facture}")

    donnees = [
        ["Numéro facture", numero_facture],
        ["Licence", numero_licence],
        ["Client", createur_nom],
        ["Montant total", _millimes_en_dt(montant_millimes)],
        ["Part archiveur (70 %)", _millimes_en_dt(part_archiveur_millimes)],
        ["Part Eterna (30 %)", _millimes_en_dt(part_eterna_millimes)],
        ["Moyen de paiement", moyen],
        ["Date", emise_le.astimezone(UTC).strftime("%d/%m/%Y")],
        ["Statut", "Paiement simulé (prototype Eterna)"],
    ]
    _tableau(elements, donnees)

    styles = getSampleStyleSheet()
    elements.append(Spacer(1, 0.5 * cm))
    elements.append(
        Paragraph(
            "⚠ Ce paiement est simulé dans le cadre d'un prototype de démonstration. "
            "Aucune transaction financière réelle n'a eu lieu.",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 0.3 * cm))
    elements.append(
        Paragraph(
            f"Émise le {emise_le.astimezone(UTC).strftime('%d/%m/%Y à %H:%M UTC')}",
            styles["Normal"],
        )
    )

    doc.build(elements)
    return tampon.getvalue()


def _sur_deux_lignes(empreinte: str) -> str:
    """Une empreinte SHA-256 (64 caractères) tient sur deux lignes dans le tableau."""
    milieu = len(empreinte) // 2
    return empreinte[:milieu] + chr(10) + empreinte[milieu:]


def generer_attestation_signature(
    *,
    titre_archive: str,
    nom_signataire: str,
    signe_le: datetime,
    texte_engagement: str,
    publiees: int,
    bloquees: list[str],
    empreinte_sha256: str,
    empreinte_original_sha256: str,
) -> bytes:
    """Attestation signée par l'archiveur (règle 9), en PDF.

    Elle reprend ce qui a été signé et l'empreinte qui permet de vérifier que le
    récapitulatif n'a pas changé depuis (règle 12 : on ajoute, on ne modifie pas).
    """
    if not REPORTLAB_DISPONIBLE:
        raise RuntimeError(
            "reportlab n'est pas installé. Ajoutez-le aux dépendances pour générer des PDF."
        )

    tampon = io.BytesIO()
    doc = SimpleDocTemplate(tampon, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm)
    elements: list[Any] = []

    _entete(elements, "Attestation de publication", f"« {escape(titre_archive)} »")
    _tableau(
        elements,
        [
            ["Archive", titre_archive],
            ["Signée par", nom_signataire],
            ["Le", signe_le.astimezone(UTC).strftime("%d/%m/%Y à %H:%M UTC")],
            ["Séquences publiées", str(publiees)],
            ["Séquences bloquées", str(len(bloquees)) if bloquees else "aucune"],
            ["Empreinte de l'attestation", _sur_deux_lignes(empreinte_sha256)],
            [
                "Empreinte de l'original",
                _sur_deux_lignes(empreinte_original_sha256),
            ],
        ],
    )

    styles = getSampleStyleSheet()
    elements.append(Spacer(1, 0.5 * cm))
    elements.append(Paragraph("Engagement de l'archiveur", styles["Heading3"]))
    elements.append(Paragraph(escape(texte_engagement), styles["Normal"]))
    if bloquees:
        elements.append(Spacer(1, 0.4 * cm))
        elements.append(Paragraph("Séquences restées bloquées", styles["Heading3"]))
        for ligne in bloquees:
            elements.append(Paragraph(f"• {escape(ligne)}", styles["Normal"]))
    elements.append(Spacer(1, 0.5 * cm))
    elements.append(
        Paragraph(
            "Transcription, sous-titres et restauration sont des couches produites par "
            "l'IA, séparées de l'original, qui n'a jamais été modifié (règle éthique 2). "
            "Cette signature est inscrite au journal d'Eterna (règle éthique 12).",
            styles["Normal"],
        )
    )
    doc.build(elements)
    return tampon.getvalue()
