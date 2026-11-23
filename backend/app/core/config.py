"""Configuration lue depuis les variables d'environnement. Aucun secret dans le code."""

from urllib.parse import urlsplit

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    secret_key: str = ""
    database_url: str = ""
    redis_url: str = ""
    s3_endpoint: str = ""
    # Adresse de MinIO vue du navigateur : les liens signés pointent ici.
    s3_endpoint_public: str = "http://localhost:9000"
    # Identifiants MinIO (mêmes variables que le conteneur minio).
    minio_root_user: str = ""
    minio_root_password: str = ""
    # Compte en lecture seule qui signe les liens remis aux navigateurs (PX-12).
    # Vide : compte principal, accepté seulement en local.
    minio_lecture_user: str = ""
    minio_lecture_password: str = ""
    s3_bucket_originaux: str = "originaux"
    s3_bucket_derives: str = "derives"
    lien_signe_duree_secondes: int = 300
    taille_max_envoi_mo: int = 4096  # 4 Go, comme annoncé à l'écran de dépôt (C3)
    # Liste séparée par des virgules dans la variable d'environnement.
    origines_autorisees: str = "http://localhost:3000"
    cookie_secure: bool = False
    mode_demo: bool = False
    # Envoi des codes de sécurité par e-mail (SMTP). Vide : pas d'envoi ; en MODE_DEMO,
    # le code s'affiche alors à l'écran. Gmail : smtp.gmail.com, port 587, et un « mot de
    # passe d'application » (pas le mot de passe du compte). Jamais dans le dépôt.
    smtp_hote: str = ""
    smtp_port: int = 587
    smtp_utilisateur: str = ""
    smtp_mot_de_passe: str = ""
    smtp_expediteur: str = ""  # vide : smtp_utilisateur

    # Transcription (worker, règle 5 : tout tourne en local).
    whisper_modele: str = "small"
    # Modèle alternatif pour la derja, comparé dans M-01. Vide : on garde whisper_modele.
    whisper_modele_derja: str = ""
    # PX-08 : LinTO (Vosk) pour la derja seulement. Désactivé : rien ne change.
    linto_derja: bool = False
    # Test de bout en bout (CI-05) : transcription, sous-titres, titres, prix et vecteurs
    # sont simulés, sans aucun modèle. Jamais en production : rien de ce qui en sort n'est réel.
    modeles_simules: bool = False
    # Recherche par le sens : vecteurs multilingues de 768 dimensions (P-06).
    embeddings_modele: str = "intfloat/multilingual-e5-base"
    # Sous-titres traduits (P-04) : M2M-100 418M (Meta, licence MIT), converti pour
    # CTranslate2 en int8. Révision figée : une mise à jour du dépôt ne change rien.
    # (NLLB-200 écarté : licence CC-BY-NC, incompatible avec les licences payantes.)
    traduction_modele: str = "jncraton/m2m100_418M-ct2-int8"
    traduction_revision: str = "7c1b2620a4e58dacecbd8bf89cfd6da7eb9eb7b0"
    # Titres et descriptions proposés (P-12) : Qwen2.5 1,5B Instruct (Apache 2.0), servi en
    # local par llama.cpp (service « llm », CPU). Qwen2.5 3B écarté : licence non commerciale.
    llm_url: str = "http://llm:8080"
    llm_depot: str = "Qwen/Qwen2.5-1.5B-Instruct-GGUF"
    llm_fichier: str = "qwen2.5-1.5b-instruct-q4_k_m.gguf"
    llm_revision: str = "91cad51170dc346986eccefdc2dd33a9da36ead9"
    # Dossier des poids téléchargés une fois (volume Docker), lus ensuite hors ligne.
    dossier_modeles: str = "/srv/modeles"

    # Paiement Flouci (https://docs.flouci.com). Clés vides : paiement Flouci simulé.
    # Environnement de test : les clés de l'application « TEST APP » du compte développeur.
    flouci_cle_publique: str = ""
    flouci_cle_privee: str = ""
    flouci_url_api: str = "https://developers.flouci.com"
    # Clés de l'application « TEST APP » : aucune somme réelle (annoncé à l'écran).
    flouci_mode_test: bool = True
    # Adresse publique de l'interface (retour après paiement) et, si l'API est joignable
    # depuis internet, du webhook (`…/api/paiements/flouci/webhook`). Vide : pas de webhook.
    url_interface: str = "http://localhost:3000"
    flouci_webhook: str = ""
    # Connexion avec Google (OpenID Connect). Vides : le bouton affiche un message clair.
    # Identifiants d'un client OAuth « Application Web » (Google Cloud), adresse de retour :
    # {url_interface}/api/comptes/google/retour. Jamais dans le dépôt.
    google_client_id: str = ""
    google_client_secret: str = ""

    @model_validator(mode="after")
    def _secrets_en_ligne(self) -> "Settings":
        """En ligne (cookies HTTPS), refuser de démarrer avec un secret absent ou d'exemple.

        Les valeurs de `.env.example` sont publiques : avec le mot de passe MinIO d'exemple,
        n'importe qui fabriquerait un lien signé vers un original ou une pièce d'identité.
        """
        if not self.cookie_secure:
            return self
        manques = []
        if len(self.secret_key) < 32 or self.secret_key.startswith("generez-"):
            manques.append("SECRET_KEY (32 caractères au moins)")
        if "changez-moi" in self.database_url:
            manques.append("POSTGRES_PASSWORD et DATABASE_URL")
        if self.minio_root_password.startswith("changez-moi"):
            manques.append("MINIO_ROOT_PASSWORD")
        if self.minio_root_password and (
            not self.minio_lecture_user or not self.minio_lecture_password
        ):
            manques.append("MINIO_LECTURE_USER et MINIO_LECTURE_PASSWORD")
        if self.redis_url and not urlsplit(self.redis_url).password:
            manques.append("REDIS_PASSWORD et REDIS_URL")
        if manques:
            raise ValueError(
                "Secrets manquants ou d'exemple : "
                + " ; ".join(manques)
                + ". Lancez python3 scripts/securiser_env.py (docs/securite.md)."
            )
        return self

    @property
    def liste_origines(self) -> list[str]:
        return [o.strip() for o in self.origines_autorisees.split(",") if o.strip()]


settings = Settings()
