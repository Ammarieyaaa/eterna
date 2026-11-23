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

from app.services.texte_arabe import lignes_visuelles

ACCENT = HexColor("#7D0C14")
GRIS = HexColor("#555555")
FOND = HexColor("#F5F3F1")
DOSSIER_POLICES = Path("/usr/share/fonts/truetype/dejavu")
LARGEUR_ARABE = 11 * cm  # laisse la place de « Cité à … » sur la même ligne
# Une suite de mots arabes. Sans DejaVu, qui a leurs formes liées, on l'omet.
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


def sans_glyphes_absents(texte: str, police: str) -> str:
    """Remplace par […] les écritures que la police n'a pas (phénicien, amharique…).

    Sinon le PDF montrerait des carrés vides. Les lettres arabes sont gardées : leurs
    formes liées sont calculées ensuite. Des mots absents qui se suivent donnent un seul […].
    """
    try:
        glyphes = pdfmetrics.getFont(police).face.charToGlyph
    except (KeyError, AttributeError):
        return texte
    marque = "".join(
        "\x00"
        if not c.isspace() and ord(c) not in glyphes and not ARABE.match(c)
        else c
        for c in texte
    )
    return re.sub(r"\x00+(?:\s+\x00+)*", "[…]", marque)


def pour_pdf(texte: str, style: ParagraphStyle) -> str:
    """Texte échappé pour un paragraphe, l'arabe lié et de droite à gauche."""
    if style.fontName.startswith("Eterna"):
        texte = sans_glyphes_absents(texte, style.fontName)
    if not ARABE.search(texte):
        return escape(texte)
    if not style.fontName.startswith("Eterna"):
        return escape(sans_arabe(texte))

    def ecrire(morceau: str) -> str:
        lignes = lignes_visuelles(
            morceau,
            LARGEUR_ARABE,
            lambda s: pdfmetrics.stringWidth(s, style.fontName, style.fontSize),
        )
        # Espaces insécables : reportlab ne doit pas recouper une ligne déjà retournée.
        return "<br/>".join(escape(ligne).replace(" ", "\u00a0") for ligne in lignes)

    arabes = sum("\u0621" <= c <= "\u064a" for c in texte)
    if arabes > sum(c.isascii() and c.isalpha() for c in texte):
        return ecrire(texte)
    morceaux, debut = [], 0
    for mention in ARABE.finditer(texte):
        morceaux += [escape(texte[debut : mention.start()]), ecrire(mention.group())]
        debut = mention.end()
    return "".join(morceaux) + escape(texte[debut:])


def _minutage(secondes: float) -> str:
    total = int(secondes)
    return f"{total // 60}:{total % 60:02d}"


def generer_fiche_culturelle(
    *,
    code: str,
    emise_le: datetime,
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
        ("Émetteur", "Eterna, plateforme d'archives audiovisuelles"),
        ("Séquence", sequence_titre),
        ("Référence", sequence_id),
        ("Archive", archive_titre),
        ("Déposée par", archiveur),
    ]
    tableau = Table(
        [
            [
                Paragraph(escape(cle), petit),
                Paragraph(pour_pdf(valeur, corps), corps),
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
        cite = f"Cité{moment} : « {pour_pdf(a['citation'], petit)} »"
        origine = "Source : Wikipédia, « {} », {}".format(
            source.get("titre", ""), source.get("licence", "")
        )
        elements.append(
            KeepTogether(
                [
                    Paragraph(f"{numero}. {escape(source.get('titre', ''))}", rubrique),
                    Paragraph(pour_pdf(a["texte"], corps), corps),
                    Paragraph(cite, petit),
                    Paragraph(
                        f"{escape(origine)} · <link href={quoteattr(url)}>{escape(url)}</link>",
                        petit,
                    ),
                ]
            )
        )

    verification = Table(
        [
            [
                [
                    Paragraph("Vérifier ce document", rubrique),
                    Paragraph(
                        "1. Ouvrez le site Eterna, sans avoir besoin de compte.<br/>"
                        "2. Tout en bas de la page, cliquez sur "
                        f"<font name='{grasse}'>« Vérifier un document »</font>.<br/>"
                        "3. Déposez-y ce fichier PDF : le moindre changement le rend non "
                        "authentique. Si vous n'avez qu'un exemplaire imprimé, saisissez "
                        f"le code <font name='{grasse}'>{escape(code)}</font> et comparez "
                        "le contenu affiché à ce document.",
                        corps,
                    ),
                ]
            ]
        ],
        colWidths=[17 * cm],
    )
    verification.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.8, ACCENT),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ]
        )
    )

    elements += [
        Spacer(1, 0.4 * cm),
        KeepTogether([verification]),
        Spacer(1, 0.2 * cm),
        Paragraph(
            "Fiche automatique d'un prototype, sans IA générative, relue et validée par "
            "l'archiveur : les phrases sont recopiées de Wikipédia, les sujets repérés "
            "dans une transcription faite par l'IA, qui peut se tromper. L'arabe y est "
            "affiché sans ses voyelles brèves ; une écriture absente de la police est "
            "remplacée par […]. Ce document n'est ni une licence ni "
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
        subject="Document vérifiable : lien « Vérifier un document » en bas du site Eterna",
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
