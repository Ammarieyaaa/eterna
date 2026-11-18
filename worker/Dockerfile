# Construit depuis la racine du dépôt (voir docker-compose.yml) :
# le worker embarque les modèles SQLAlchemy de backend/app pour partager le schéma avec l'API.
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY worker/requirements.txt worker/requirements.txt
RUN pip install --no-cache-dir --default-timeout=120 --retries 10 -r worker/requirements.txt
COPY backend/app backend/app
COPY worker worker
ENV PYTHONPATH=/srv/backend:/srv/worker
WORKDIR /srv/worker
RUN useradd --create-home eterna \
    && mkdir -p /srv/modeles /srv/mesures && chown eterna /srv/modeles /srv/mesures
USER eterna
# REDIS_URL vient du .env (docker compose).
CMD ["sh", "-c", "exec rq worker --url \"$REDIS_URL\" eterna"]
