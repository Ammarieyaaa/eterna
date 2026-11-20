"""Envoi d'e-mails (codes de sécurité) par SMTP.

Fonctionne avec n'importe quel serveur SMTP, par exemple Gmail (`smtp.gmail.com`, port
587, STARTTLS, avec un mot de passe d'application). Le port 465 utilise TLS dès la
connexion. Les identifiants viennent de `.env` (SMTP_*), jamais du dépôt.

Règle 5 : seul un code de sécurité part par e-mail ; aucune archive, aucun extrait.
"""

from __future__ import annotations

import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

from app.core.config import settings

DELAI_SMTP_S = 15


class EnvoiCourrielImpossible(Exception):
    """Le serveur SMTP a refusé ou n'a pas répondu."""


def configure() -> bool:
    """Vrai si l'envoi d'e-mails est branché (hôte, identifiant et mot de passe)."""
    return bool(
        settings.smtp_hote and settings.smtp_utilisateur and settings.smtp_mot_de_passe
    )


def masquer(adresse: str) -> str:
    """« nadia.benali@exemple.org » → « n•••@exemple.org » (affiché à l'écran)."""
    local, _, domaine = adresse.partition("@")
    if not domaine:
        return "•••"
    return f"{local[:1]}•••@{domaine}"


def _message(destinataire: str, sujet: str, texte: str) -> EmailMessage:
    expediteur = settings.smtp_expediteur or settings.smtp_utilisateur
    message = EmailMessage()
    message["From"] = formataddr(("Eterna", expediteur))
    message["To"] = destinataire
    message["Subject"] = sujet
    message["Message-ID"] = make_msgid(domain=expediteur.partition("@")[2] or None)
    message.set_content(texte)
    return message


def envoyer(destinataire: str, sujet: str, texte: str) -> None:
    """Envoie un e-mail texte. Lève EnvoiCourrielImpossible si rien n'est parti."""
    if not configure():
        raise EnvoiCourrielImpossible("L'envoi d'e-mails n'est pas configuré.")
    message = _message(destinataire, sujet, texte)
    contexte = ssl.create_default_context()
    try:
        if settings.smtp_port == 465:
            serveur: smtplib.SMTP = smtplib.SMTP_SSL(
                settings.smtp_hote,
                settings.smtp_port,
                timeout=DELAI_SMTP_S,
                context=contexte,
            )
        else:
            serveur = smtplib.SMTP(
                settings.smtp_hote, settings.smtp_port, timeout=DELAI_SMTP_S
            )
        with serveur:
            if settings.smtp_port != 465:
                serveur.starttls(context=contexte)
            serveur.login(settings.smtp_utilisateur, settings.smtp_mot_de_passe)
            serveur.send_message(message)
    except (OSError, smtplib.SMTPException) as erreur:
        # Jamais le mot de passe ni le code dans le message d'erreur.
        raise EnvoiCourrielImpossible(
            f"L'e-mail n'a pas pu partir ({type(erreur).__name__})."
        ) from None


def texte_code(code: str, objet: str, minutes: int) -> str:
    """Corps de l'e-mail d'un code de sécurité."""
    return (
        f"Bonjour,\n\n"
        f"Votre code de sécurité Eterna pour {objet} : {code}\n\n"
        f"Il est valable {minutes} minutes et ne sert qu'une fois. Ne le communiquez à "
        f"personne : l'équipe Eterna ne vous le demandera jamais.\n\n"
        f"Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.\n\n"
        f"— Eterna\n"
    )
