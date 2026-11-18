"""Configuration lue depuis les variables d'environnement. Aucun secret dans le code."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    secret_key: str = ""
    database_url: str = ""
    redis_url: str = ""
    s3_endpoint: str = ""
    s3_bucket_originaux: str = "originaux"
    s3_bucket_derives: str = "derives"
    lien_signe_duree_secondes: int = 300
    taille_max_envoi_mo: int = 2048
    # Liste séparée par des virgules dans la variable d'environnement.
    origines_autorisees: str = "http://localhost:3000"
    cookie_secure: bool = False
    mode_demo: bool = False

    @property
    def liste_origines(self) -> list[str]:
        return [o.strip() for o in self.origines_autorisees.split(",") if o.strip()]


settings = Settings()
