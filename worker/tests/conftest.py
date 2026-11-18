"""Fixtures du worker : réutilise la base de test de l'API (`backend/tests/conftest.py`).

Lancer depuis la racine du dépôt :

    PYTHONPATH=backend:worker python -m pytest -q worker/tests -m 'not lent'
"""

import importlib.util
from pathlib import Path

_CONFTEST_API = (
    Path(__file__).resolve().parents[2] / "backend" / "tests" / "conftest.py"
)
_spec = importlib.util.spec_from_file_location("conftest_api", _CONFTEST_API)
assert _spec and _spec.loader
_conftest_api = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_conftest_api)

moteur = _conftest_api.moteur
db = _conftest_api.db


def pytest_configure(config):
    config.addinivalue_line(
        "markers", "lent: test avec le vrai modèle Whisper (exclu de la CI)"
    )
