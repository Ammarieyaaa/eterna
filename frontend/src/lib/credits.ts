/**
 * Crédits et licences (`/credits`). Licences relevées le 22 novembre 2026 dans les paquets
 * installés, les fiches des modèles et les notices des jeux de données.
 * Articles et photographies : `credits.genere.json` (scripts/construire_credits.py).
 */

export type Credit = { nom: string; auteur: string; usage: string; licence: string; url: string };

export const MODELES: Credit[] = [
  { nom: "Whisper small", auteur: "OpenAI", usage: "transcription", licence: "Apache 2.0", url: "https://huggingface.co/openai/whisper-small" },
  { nom: "LinTO ASR tunisien 0.1", auteur: "LINAGORA", usage: "transcription de la derja", licence: "Apache 2.0", url: "https://huggingface.co/linagora/linto-asr-ar-tn-0.1" },
  { nom: "M2M-100 418M", auteur: "Meta AI (conversion CTranslate2 : jncraton)", usage: "traduction des sous-titres", licence: "MIT", url: "https://huggingface.co/facebook/m2m100_418M" },
  { nom: "Multilingual E5 base", auteur: "Liang Wang et al., intfloat", usage: "recherche par le sens", licence: "MIT", url: "https://huggingface.co/intfloat/multilingual-e5-base" },
  { nom: "Qwen2.5-1.5B-Instruct", auteur: "Équipe Qwen, Alibaba Cloud", usage: "titres et descriptions proposés", licence: "Apache 2.0", url: "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF" },
];

export const DONNEES: Credit[] = [
  { nom: "TunSwitch", auteur: "A. A. Ben Abdallah, A. Kabboudi, A. Kanoun, S. Zaiem (2023)", usage: "mesure de la transcription de la derja", licence: "CC BY 4.0", url: "https://zenodo.org/records/8370566" },
  { nom: "FLORES-200", auteur: "NLLB Team, Meta AI (2022)", usage: "mesure de la traduction", licence: "CC BY-SA 4.0", url: "https://github.com/facebookresearch/flores" },
];

export const LOGICIELS: Credit[] = [
  { nom: "FFmpeg", auteur: "Projet FFmpeg", usage: "vidéo, son, restauration", licence: "GPL 2.0 ou ultérieure", url: "https://ffmpeg.org/legal.html" },
  { nom: "faster-whisper et CTranslate2", auteur: "SYSTRAN, OpenNMT", usage: "exécution des modèles", licence: "MIT", url: "https://github.com/SYSTRAN/faster-whisper" },
  { nom: "Vosk", auteur: "Alpha Cephei", usage: "exécution de LinTO", licence: "Apache 2.0", url: "https://github.com/alphacep/vosk-api" },
  { nom: "llama.cpp", auteur: "ggml-org et contributeurs", usage: "modèle de langue", licence: "MIT", url: "https://github.com/ggml-org/llama.cpp" },
  { nom: "PyTorch", auteur: "PyTorch Contributors", usage: "calcul", licence: "BSD 3-Clause, Apache 2.0 et autres", url: "https://github.com/pytorch/pytorch/blob/main/LICENSE" },
  { nom: "Sentence Transformers", auteur: "UKP Lab, Hugging Face", usage: "vecteurs de recherche", licence: "Apache 2.0", url: "https://github.com/huggingface/sentence-transformers" },
  { nom: "SentencePiece", auteur: "Google", usage: "découpage des mots à traduire", licence: "Apache 2.0", url: "https://github.com/google/sentencepiece" },
  { nom: "PySceneDetect", auteur: "Brandon Castellano", usage: "changements de plan", licence: "BSD 3-Clause", url: "https://www.scenedetect.com" },
  { nom: "OpenCV", auteur: "OpenCV team", usage: "lecture des images", licence: "Apache 2.0", url: "https://opencv.org/license/" },
  { nom: "CodeCarbon", auteur: "CodeCarbon contributors", usage: "mesure de l'énergie", licence: "MIT", url: "https://github.com/mlco2/codecarbon" },
  { nom: "FastAPI, Pydantic, SQLAlchemy et Alembic", auteur: "leurs auteurs et contributeurs", usage: "API", licence: "MIT", url: "https://fastapi.tiangolo.com" },
  { nom: "Psycopg", auteur: "The Psycopg Team", usage: "accès à la base", licence: "LGPL 3.0", url: "https://www.psycopg.org" },
  { nom: "Boto3", auteur: "Amazon Web Services", usage: "accès au stockage", licence: "Apache 2.0", url: "https://github.com/boto/boto3" },
  { nom: "RQ", auteur: "Vincent Driessen et contributeurs", usage: "file de tâches", licence: "BSD 2-Clause", url: "https://python-rq.org" },
  { nom: "ReportLab", auteur: "ReportLab Inc.", usage: "documents PDF", licence: "BSD", url: "https://www.reportlab.com" },
  { nom: "argon2-cffi et SlowApi", auteur: "Hynek Schlawack, Laurent Savaete", usage: "mots de passe, limitation de débit", licence: "MIT", url: "https://github.com/hynek/argon2-cffi" },
  { nom: "PostgreSQL et pgvector", auteur: "PostgreSQL Global Development Group, Andrew Kane", usage: "base de données", licence: "Licence PostgreSQL", url: "https://www.postgresql.org/about/licence/" },
  { nom: "MinIO", auteur: "MinIO, Inc. (paquet Pigsty)", usage: "stockage des fichiers", licence: "AGPL 3.0", url: "https://github.com/minio/minio" },
  { nom: "Redis 7.4", auteur: "Redis Ltd.", usage: "codes et file de tâches", licence: "RSALv2 ou SSPLv1 (code source disponible)", url: "https://redis.io/legal/licenses/" },
  { nom: "Next.js, React et Tailwind CSS", auteur: "Vercel, Meta, Tailwind Labs", usage: "interface", licence: "MIT", url: "https://nextjs.org" },
];

export const POLICES: Credit[] = [
  { nom: "Archivo et Archivo Narrow", auteur: "Omnibus-Type", usage: "titres et textes", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/Archivo" },
  { nom: "Montserrat", auteur: "Julieta Ulanovsky et contributeurs", usage: "typographie", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/Montserrat" },
  { nom: "Newsreader", auteur: "Production Type", usage: "paroles transcrites", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/Newsreader" },
  { nom: "DejaVu", auteur: "Bitstream et équipe DejaVu", usage: "documents PDF", licence: "Licence Bitstream Vera et domaine public", url: "https://dejavu-fonts.github.io/License.html" },
  { nom: "Lucide", auteur: "Lucide Contributors", usage: "icônes", licence: "ISC", url: "https://lucide.dev/license" },
];
