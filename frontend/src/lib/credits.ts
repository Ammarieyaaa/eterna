/**
 * Crédits et licences (`/credits`). Licences relevées le 22 novembre 2026 dans les paquets
 * installés, les fiches des modèles et les notices des jeux de données (IBM Plex Sans Arabic
 * et next-intl ajoutés le 23 novembre, avec l'interface en arabe et en anglais).
 * Articles et photographies : `credits.genere.json` (scripts/construire_credits.py).
 *
 * Les noms, auteurs et licences ci-dessous sont les mêmes dans toutes les langues. Ce qui
 * change d'une langue à l'autre est dans les traductions, espace « credits_page.items » :
 * l'usage de chaque élément, et le nom, l'auteur ou la licence quand ils contiennent des mots
 * (« et contributeurs », « ou ultérieure »…).
 */

export type Credit = { id: string; nom: string; auteur: string; licence: string; url: string };

export const MODELES: Credit[] = [
  { id: "whisper", nom: "Whisper small", auteur: "OpenAI", licence: "Apache 2.0", url: "https://huggingface.co/openai/whisper-small" },
  { id: "linto", nom: "LinTO ASR 0.1", auteur: "LINAGORA", licence: "Apache 2.0", url: "https://huggingface.co/linagora/linto-asr-ar-tn-0.1" },
  { id: "m2m", nom: "M2M-100 418M", auteur: "Meta AI, jncraton", licence: "MIT", url: "https://huggingface.co/facebook/m2m100_418M" },
  { id: "e5", nom: "Multilingual E5 base", auteur: "Liang Wang et al., intfloat", licence: "MIT", url: "https://huggingface.co/intfloat/multilingual-e5-base" },
  { id: "qwen", nom: "Qwen2.5-1.5B-Instruct", auteur: "Qwen, Alibaba Cloud", licence: "Apache 2.0", url: "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF" },
];

export const DONNEES: Credit[] = [
  { id: "tunswitch", nom: "TunSwitch", auteur: "A. A. Ben Abdallah, A. Kabboudi, A. Kanoun, S. Zaiem (2023)", licence: "CC BY 4.0", url: "https://zenodo.org/records/8370566" },
  { id: "flores", nom: "FLORES-200", auteur: "NLLB Team, Meta AI (2022)", licence: "CC BY-SA 4.0", url: "https://github.com/facebookresearch/flores" },
];

export const LOGICIELS: Credit[] = [
  { id: "ffmpeg", nom: "FFmpeg", auteur: "FFmpeg", licence: "GPL 2.0+", url: "https://ffmpeg.org/legal.html" },
  { id: "faster_whisper", nom: "faster-whisper, CTranslate2", auteur: "SYSTRAN, OpenNMT", licence: "MIT", url: "https://github.com/SYSTRAN/faster-whisper" },
  { id: "vosk", nom: "Vosk", auteur: "Alpha Cephei", licence: "Apache 2.0", url: "https://github.com/alphacep/vosk-api" },
  { id: "llama", nom: "llama.cpp", auteur: "ggml-org", licence: "MIT", url: "https://github.com/ggml-org/llama.cpp" },
  { id: "pytorch", nom: "PyTorch", auteur: "PyTorch Contributors", licence: "BSD 3-Clause, Apache 2.0", url: "https://github.com/pytorch/pytorch/blob/main/LICENSE" },
  { id: "sentence_transformers", nom: "Sentence Transformers", auteur: "UKP Lab, Hugging Face", licence: "Apache 2.0", url: "https://github.com/huggingface/sentence-transformers" },
  { id: "sentencepiece", nom: "SentencePiece", auteur: "Google", licence: "Apache 2.0", url: "https://github.com/google/sentencepiece" },
  { id: "pyscenedetect", nom: "PySceneDetect", auteur: "Brandon Castellano", licence: "BSD 3-Clause", url: "https://www.scenedetect.com" },
  { id: "opencv", nom: "OpenCV", auteur: "OpenCV team", licence: "Apache 2.0", url: "https://opencv.org/license/" },
  { id: "codecarbon", nom: "CodeCarbon", auteur: "CodeCarbon contributors", licence: "MIT", url: "https://github.com/mlco2/codecarbon" },
  { id: "fastapi", nom: "FastAPI, Pydantic, SQLAlchemy, Alembic", auteur: "FastAPI, Pydantic, SQLAlchemy", licence: "MIT", url: "https://fastapi.tiangolo.com" },
  { id: "psycopg", nom: "Psycopg", auteur: "The Psycopg Team", licence: "LGPL 3.0", url: "https://www.psycopg.org" },
  { id: "boto3", nom: "Boto3", auteur: "Amazon Web Services", licence: "Apache 2.0", url: "https://github.com/boto/boto3" },
  { id: "rq", nom: "RQ", auteur: "Vincent Driessen", licence: "BSD 2-Clause", url: "https://python-rq.org" },
  { id: "reportlab", nom: "ReportLab", auteur: "ReportLab Inc.", licence: "BSD", url: "https://www.reportlab.com" },
  { id: "argon2", nom: "argon2-cffi, SlowApi", auteur: "Hynek Schlawack, Laurent Savaete", licence: "MIT", url: "https://github.com/hynek/argon2-cffi" },
  { id: "postgresql", nom: "PostgreSQL, pgvector", auteur: "PostgreSQL Global Development Group, Andrew Kane", licence: "PostgreSQL", url: "https://www.postgresql.org/about/licence/" },
  { id: "minio", nom: "MinIO", auteur: "MinIO, Inc.", licence: "AGPL 3.0", url: "https://github.com/minio/minio" },
  { id: "redis", nom: "Redis", auteur: "Redis Ltd.", licence: "RSALv2, SSPLv1", url: "https://redis.io/legal/licenses/" },
  { id: "nextjs", nom: "Next.js, React, Tailwind CSS", auteur: "Vercel, Meta, Tailwind Labs", licence: "MIT", url: "https://nextjs.org" },
  { id: "next_intl", nom: "next-intl", auteur: "Jan Amann", licence: "MIT", url: "https://github.com/amannn/next-intl" },
];

export const POLICES: Credit[] = [
  { id: "archivo", nom: "Archivo, Archivo Narrow", auteur: "Omnibus-Type", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/Archivo" },
  { id: "montserrat", nom: "Montserrat", auteur: "Julieta Ulanovsky", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/Montserrat" },
  { id: "newsreader", nom: "Newsreader", auteur: "Production Type", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/Newsreader" },
  { id: "plex_arabic", nom: "IBM Plex Sans Arabic", auteur: "IBM Corp.", licence: "SIL Open Font License 1.1", url: "https://fonts.google.com/specimen/IBM+Plex+Sans+Arabic" },
  { id: "dejavu", nom: "DejaVu", auteur: "Bitstream, DejaVu", licence: "Bitstream Vera", url: "https://dejavu-fonts.github.io/License.html" },
  { id: "lucide", nom: "Lucide", auteur: "Lucide Contributors", licence: "ISC", url: "https://lucide.dev/license" },
];
