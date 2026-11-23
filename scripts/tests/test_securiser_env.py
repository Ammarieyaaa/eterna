"""PX-12 : `.env` sans secret d'exemple, sans écraser ceux déjà choisis."""

import securiser_env as s

EXEMPLE = """SECRET_KEY=generez-une-cle-longue-et-aleatoire
POSTGRES_PASSWORD=changez-moi
DATABASE_URL=postgresql+psycopg://eterna:changez-moi@db:5432/eterna
REDIS_URL=redis://redis:6379/0
MINIO_ROOT_PASSWORD=changez-moi-aussi
SMTP_MOT_DE_PASSE=garde-moi
"""


def test_exemples_remplaces_et_urls_coherentes():
    texte = s.appliquer(EXEMPLE, s.nouveaux_secrets(s.lire(EXEMPLE)))
    v = s.lire(texte)
    assert "changez-moi" not in texte and "generez-" not in texte
    assert f":{v['POSTGRES_PASSWORD']}@db" in v["DATABASE_URL"]
    assert v["REDIS_URL"] == f"redis://:{v['REDIS_PASSWORD']}@redis:6379/0"
    assert v["MINIO_LECTURE_PASSWORD"] != v["MINIO_ROOT_PASSWORD"]
    assert v["SMTP_MOT_DE_PASSE"] == "garde-moi"
    assert s.nouveaux_secrets(v) == {}  # relancer ne change plus rien


def test_sans_appliquer_rien_n_est_ecrit(tmp_path):
    fichier = tmp_path / ".env"
    fichier.write_text(EXEMPLE)
    assert s.main(["--fichier", str(fichier)]) == 0
    assert fichier.read_text() == EXEMPLE


def test_copie_de_l_ancien_fichier_lisible_par_soi_seul(tmp_path):
    fichier = tmp_path / ".env"
    fichier.write_text(EXEMPLE)
    assert s.main(["--fichier", str(fichier), "--appliquer"]) == 0
    [copie] = tmp_path.glob(".env.avant-*")
    assert copie.read_text() == EXEMPLE and copie.stat().st_mode & 0o077 == 0
