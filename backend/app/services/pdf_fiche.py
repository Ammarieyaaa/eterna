"""Fiche culturelle en PDF (P-15) : document émis par Eterna, vérifiable.

Un PDF protégé contre la modification se contourne : la protection dissuade, elle ne
prouve rien. La preuve est au journal (règle 12), qui garde le code du document et
l'empreinte SHA-256 du fichier exact ; la page `/verifier` les compare.
"""

from __future__ import annotations

import io
import re
import secrets
from datetime import datetime
from functools import lru_cache
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.lib.pdfencrypt import StandardEncryption
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

ACCENT = HexColor("#7D0C14")
GRIS = HexColor("#555555")
FOND = HexColor("#F5F3F1")
DOSSIER_POLICES = Path("/usr/share/fonts/truetype/dejavu")
# reportlab ne lie pas les lettres arabes : plutôt que de les déformer, on les omet,
# et le document le dit.
ARABE = re.compile(
    r"[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]"
    r"(?:[^A-Za-zÀ-ÿ0-9()\[\];,.]*[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿])*"
)


@lru_cache(maxsize=1)
def _polices() -> tuple[str, str]:
    """DejaVu (accents, phonétique, cyrillique) si elle est là, sinon Helvetica."""
    normale = DOSSIER_POLICES / "DejaVuSans.ttf"
    grasse = DOSSIER_POLICES / "DejaVuSans-Bold.ttf"
    if not (normale.exists() and grasse.exists()):
        return "Helvetica", "Helvetica-Bold"
    pdfmetrics.registerFont(TTFont("Eterna", str(normale)))
    pdfmetrics.registerFont(TTFont("Eterna-Gras", str(grasse)))
    return "Eterna", "Eterna-Gras"


def sans_arabe(texte: str) -> str:
    return ARABE.sub("[…]", texte)


def _minutage(secondes: float) -> str:
    total = int(secondes)
    return f"{total // 60}:{total % 60:02d}"


def generer_fiche_culturelle(
    *,
    code: str,
    emise_le: datetime,
    adresse_site: str,
    adresse_verification: str,
    sequence_titre: str,
    sequence_id: str,
    archive_titre: str,
    archiveur: str,
    affirmations: list[dict],
    sources: list[dict],
) -> bytes:
    normale, grasse = _polices()

    def style(nom: str, taille: float, **options) -> ParagraphStyle:
        options.setdefault("fontName", normale)
        options.setdefault("leading", taille * 1.4)
        return ParagraphStyle(nom, fontSize=taille, **options)

    corps = style("corps", 10)
    petit = style("petit", 8, textColor=GRIS)
    marque = style("marque", 20, fontName=grasse, textColor=ACCENT)
    titre = style("titre", 16, fontName=grasse, spaceBefore=8, spaceAfter=10)
    rubrique = style("rubrique", 11, fontName=grasse, textColor=ACCENT, spaceBefore=8)

    identite = [
        ("Code de vérification", code),
        ("Émis le", emise_le.strftime("%d/%m/%Y à %H:%M UTC")),
        ("Émetteur", f"Eterna, {adresse_site}"),
        ("Séquence", sequence_titre),
        ("Référence", sequence_id),
        ("Archive", archive_titre),
        ("Déposée par", archiveur),
    ]
    tableau = Table(
        [
            [
                Paragraph(escape(cle), petit),
                Paragraph(escape(sans_arabe(valeur)), corps),
            ]
            for cle, valeur in identite
        ],
        colWidths=[4.2 * cm, 12.8 * cm],
    )
    tableau.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), FOND),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
            ]
        )
    )

    elements = [
        Paragraph("eterna", marque),
        Spacer(1, 0.2 * cm),
        Paragraph("Plateforme d'archives audiovisuelles de la francophonie", petit),
        Paragraph("Fiche culturelle", titre),
        tableau,
        Spacer(1, 0.4 * cm),
    ]

    par_id = {s["id"]: s for s in sources}
    for numero, a in enumerate(affirmations, start=1):
        source = par_id.get(a["source"], {})
        url = source.get("url", "")
        # Une ancienne fiche peut ne pas avoir de minutage.
        moment = f" à {_minutage(a['debut_s'])}" if "debut_s" in a else ""
        cite = f"Cité{moment} : « {sans_arabe(a['citation'])} »"
        origine = "Source : Wikipédia, « {} », {}".format(
            source.get("titre", ""), source.get("licence", "")
        )
        elements.append(
            KeepTogether(
                [
                    Paragraph(f"{numero}. {escape(source.get('titre', ''))}", rubrique),
                    Paragraph(escape(sans_arabe(a["texte"])), corps),
                    Paragraph(escape(cite), petit),
                    Paragraph(
                        f"{escape(origine)} · <link href={quoteattr(url)}>{escape(url)}</link>",
                        petit,
                    ),
                ]
            )
        )

    qr = QrCodeWidget(adresse_verification, barLevel="M")
    x1, y1, x2, y2 = qr.getBounds()
    cote = 2.8 * cm
    dessin = Drawing(
        cote, cote, transform=[cote / (x2 - x1), 0, 0, cote / (y2 - y1), 0, 0]
    )
    dessin.add(qr)
    controle = Table(
        [
            [
                dessin,
                [
                    Paragraph("Vérifier ce document", rubrique),
                    Paragraph(
                        "Scannez le code, ou saisissez "
                        f"<font name='{grasse}'>{escape(code)}</font> sur "
                        f"{escape(adresse_site)}/verifier : le contenu émis par Eterna "
                        "s'y affiche. Vous pouvez aussi y contrôler le fichier : le "
                        "moindre changement le rend non authentique.",
                        petit,
                    ),
                ],
            ]
        ],
        colWidths=[3.3 * cm, 13.7 * cm],
    )
    controle.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "MIDDLE")]))

    elements += [
        Spacer(1, 0.4 * cm),
        KeepTogether([controle]),
        Spacer(1, 0.2 * cm),
        Paragraph(
            "Fiche automatique d'un prototype, sans IA générative, non relue par "
            "l'archiveur : les phrases sont recopiées de Wikipédia, les sujets repérés "
            "dans une transcription faite par l'IA, qui peut se tromper. Les mentions en "
            "écriture arabe sont remplacées par […]. Ce document n'est ni une licence ni "
            "une preuve des faits cités : il atteste seulement ce qu'Eterna a émis. Les "
            "phrases de Wikipédia restent réutilisables sous CC BY-SA 4.0.",
            petit,
        ),
    ]

    def pied(canvas, doc) -> None:
        canvas.saveState()
        canvas.setFont(normale, 8)
        canvas.setFillColor(GRIS)
        canvas.drawString(2 * cm, 1.1 * cm, f"Eterna · {code}")
        canvas.drawRightString(A4[0] - 2 * cm, 1.1 * cm, f"page {doc.page}")
        canvas.restoreState()

    tampon = io.BytesIO()
    doc = SimpleDocTemplate(
        tampon,
        pagesize=A4,
        leftMargin=2 * cm,
        rightMargin=2 * cm,
        topMargin=1.2 * cm,
        bottomMargin=1.5 * cm,
        title=f"Fiche culturelle Eterna {code}",
        author="Eterna",
        subject=f"Document vérifiable : {adresse_verification}",
        # Lecture, impression et copie permises (CC BY-SA) ; modification refusée.
        encrypt=StandardEncryption(
            "",
            ownerPassword=secrets.token_hex(24),
            canPrint=1,
            canModify=0,
            canCopy=1,
            canAnnotate=0,
            strength=128,
        ),
    )
    doc.build(elements, onFirstPage=pied, onLaterPages=pied)
    return tampon.getvalue()
