"""Schéma initial : tables, recherche vectorielle, vue de visibilité, journal immuable.

Révision : 0001
Précédente : aucune
Créée le : 2026-11-18

Règles éthiques appliquées dans la base :
- règles 1 et 10 : la vue « sequences_visibles » ne montre qu'une séquence publiée,
  d'une archive publiée aux droits détenus, sans personne filmée sans accord
  et sans demande de retrait en cours ou acceptée ;
- règle 12 : un déclencheur refuse UPDATE, DELETE et TRUNCATE sur « journal ».
"""

from collections.abc import Sequence

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

VUE_SEQUENCES_VISIBLES = """
CREATE VIEW sequences_visibles AS
SELECT s.*
FROM sequence AS s
JOIN archive AS a ON a.id = s.archive_id
WHERE s.statut = 'publiee'
  AND a.statut = 'publiee'
  AND a.droits_detenus
  AND NOT EXISTS (
    SELECT 1 FROM demande_retrait AS d
    WHERE d.sequence_id = s.id AND d.statut IN ('a_decider', 'retiree')
  )
  AND NOT EXISTS (
    SELECT 1 FROM accord_personne AS p
    WHERE p.sequence_id = s.id AND p.statut <> 'accord'
  )
"""

FONCTION_JOURNAL_IMMUABLE = """
CREATE FUNCTION journal_interdire_modification() RETURNS trigger
LANGUAGE plpgsql AS 11796
BEGIN
  RAISE EXCEPTION 'Le journal est immuable : % interdit sur la table journal (règle 12).', TG_OP
    USING ERRCODE = 'P0001',
          HINT = 'On ajoute une nouvelle ligne, on ne modifie ni n''efface jamais.';
END;
11796
"""

DECLENCHEUR_JOURNAL_IMMUABLE = """
CREATE TRIGGER journal_immuable
BEFORE UPDATE OR DELETE OR TRUNCATE ON journal
FOR EACH STATEMENT EXECUTE FUNCTION journal_interdire_modification()
"""


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")

    op.create_table(
        "journal",
        sa.Column("id", sa.BigInteger(), sa.Identity(always=False), nullable=False),
        sa.Column(
            "horodatage",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("acteur", sa.String(length=100), nullable=False),
        sa.Column("action", sa.String(length=100), nullable=False),
        sa.Column("objet_type", sa.String(length=50), nullable=True),
        sa.Column("objet_id", sa.String(length=100), nullable=True),
        sa.Column(
            "details",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column("empreinte_precedente", sa.String(length=64), nullable=False),
        sa.Column("empreinte", sa.String(length=64), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_journal")),
        sa.UniqueConstraint("empreinte", name=op.f("uq_journal_empreinte")),
    )
    op.create_table(
        "utilisateur",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("nom", sa.String(length=200), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False),
        sa.Column("organisation", sa.String(length=200), nullable=True),
        sa.Column("telephone", sa.String(length=30), nullable=True),
        sa.Column("mot_de_passe_hash", sa.String(length=255), nullable=False),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "role IN ('createur', 'archiveur', 'admin')",
            name=op.f("ck_utilisateur_role_valide"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_utilisateur")),
        sa.UniqueConstraint("email", name=op.f("uq_utilisateur_email")),
    )
    op.create_table(
        "archive",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("proprietaire_id", sa.Uuid(), nullable=False),
        sa.Column("titre", sa.String(length=300), nullable=False),
        sa.Column("annee", sa.Integer(), nullable=True),
        sa.Column("lieu", sa.String(length=200), nullable=True),
        sa.Column(
            "langues",
            sa.ARRAY(sa.String(length=10)),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("cle_original", sa.String(length=500), nullable=False),
        sa.Column("empreinte_sha256", sa.String(length=64), nullable=False),
        sa.Column("duree_s", sa.Float(), nullable=True),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'depose'"),
            nullable=False,
        ),
        sa.Column(
            "options_ia",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "droits_detenus",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column(
            "accord_personnes",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column(
            "modifie_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "statut IN ('depose', 'en_preparation', 'a_verifier', 'publiee', 'bloquee')",
            name=op.f("ck_archive_statut_valide"),
        ),
        sa.CheckConstraint(
            "duree_s IS NULL OR duree_s >= 0", name=op.f("ck_archive_duree_positive")
        ),
        sa.ForeignKeyConstraint(
            ["proprietaire_id"],
            ["utilisateur.id"],
            name=op.f("fk_archive_proprietaire_id_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_archive")),
    )
    op.create_table(
        "session",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("jeton_hash", sa.String(length=128), nullable=False),
        sa.Column("utilisateur_id", sa.Uuid(), nullable=False),
        sa.Column("expire_le", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["utilisateur_id"],
            ["utilisateur.id"],
            name=op.f("fk_session_utilisateur_id_utilisateur"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_session")),
        sa.UniqueConstraint("jeton_hash", name=op.f("uq_session_jeton_hash")),
    )
    op.create_table(
        "attestation",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("archive_id", sa.Uuid(), nullable=False),
        sa.Column("signataire_id", sa.Uuid(), nullable=False),
        sa.Column("nom_complet", sa.String(length=200), nullable=False),
        sa.Column("texte_engagement", sa.Text(), nullable=False),
        sa.Column(
            "recapitulatif", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("empreinte_sha256", sa.String(length=64), nullable=False),
        sa.Column(
            "signe_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["archive_id"],
            ["archive.id"],
            name=op.f("fk_attestation_archive_id_archive"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["signataire_id"],
            ["utilisateur.id"],
            name=op.f("fk_attestation_signataire_id_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_attestation")),
    )
    op.create_table(
        "sequence",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("archive_id", sa.Uuid(), nullable=False),
        sa.Column("numero", sa.Integer(), nullable=False),
        sa.Column("debut_s", sa.Float(), nullable=False),
        sa.Column("fin_s", sa.Float(), nullable=False),
        sa.Column("raison_coupure", sa.String(length=100), nullable=True),
        sa.Column("titre", sa.String(length=300), nullable=True),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("lieu", sa.String(length=200), nullable=True),
        sa.Column("annee", sa.Integer(), nullable=True),
        sa.Column(
            "mots_cles",
            sa.ARRAY(sa.String(length=100)),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column(
            "validations",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
        sa.Column("prix_documentaire_millimes", sa.BigInteger(), nullable=True),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'brouillon'"),
            nullable=False,
        ),
        sa.Column("motif_blocage", sa.Text(), nullable=True),
        sa.Column("cle_apercu", sa.String(length=500), nullable=True),
        sa.Column("cle_vignette", sa.String(length=500), nullable=True),
        sa.Column(
            "modifie_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "statut IN ('brouillon', 'publiee', 'bloquee')",
            name=op.f("ck_sequence_statut_valide"),
        ),
        sa.CheckConstraint(
            "fin_s > debut_s", name=op.f("ck_sequence_bornes_ordonnees")
        ),
        sa.CheckConstraint(
            "prix_documentaire_millimes IS NULL OR prix_documentaire_millimes >= 0",
            name=op.f("ck_sequence_prix_positif"),
        ),
        sa.ForeignKeyConstraint(
            ["archive_id"],
            ["archive.id"],
            name=op.f("fk_sequence_archive_id_archive"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sequence")),
        sa.UniqueConstraint(
            "archive_id", "numero", name=op.f("uq_sequence_archive_id_numero")
        ),
    )
    op.create_table(
        "tache_preparation",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("archive_id", sa.Uuid(), nullable=False),
        sa.Column("etape", sa.String(length=40), nullable=False),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'en_attente'"),
            nullable=False,
        ),
        sa.Column(
            "progression", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column(
            "modifie_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "statut IN ('en_attente', 'en_cours', 'terminee', 'echouee')",
            name=op.f("ck_tache_preparation_statut_valide"),
        ),
        sa.CheckConstraint(
            "progression BETWEEN 0 AND 100",
            name=op.f("ck_tache_preparation_progression_bornee"),
        ),
        sa.ForeignKeyConstraint(
            ["archive_id"],
            ["archive.id"],
            name=op.f("fk_tache_preparation_archive_id_archive"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_tache_preparation")),
        sa.UniqueConstraint(
            "archive_id", "etape", name=op.f("uq_tache_preparation_archive_id_etape")
        ),
    )
    op.create_table(
        "accord_personne",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'manquant'"),
            nullable=False,
        ),
        sa.Column("cle_document", sa.String(length=500), nullable=True),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "statut IN ('accord', 'manquant', 'refuse')",
            name=op.f("ck_accord_personne_statut_valide"),
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_accord_personne_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_accord_personne")),
    )
    op.create_table(
        "demande_education",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("createur_id", sa.Uuid(), nullable=False),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("etablissement", sa.String(length=300), nullable=False),
        sa.Column("statut_personne", sa.String(length=50), nullable=False),
        sa.Column("projet", sa.Text(), nullable=False),
        sa.Column("cle_justificatif", sa.String(length=500), nullable=True),
        sa.Column(
            "decision",
            sa.String(length=20),
            server_default=sa.text("'en_attente'"),
            nullable=False,
        ),
        sa.Column("motif_refus", sa.Text(), nullable=True),
        sa.Column("decide_par", sa.Uuid(), nullable=True),
        sa.Column("decide_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "decision <> 'refusee' OR motif_refus IS NOT NULL",
            name=op.f("ck_demande_education_refus_motive"),
        ),
        sa.CheckConstraint(
            "decision IN ('en_attente', 'acceptee', 'refusee')",
            name=op.f("ck_demande_education_decision_valide"),
        ),
        sa.ForeignKeyConstraint(
            ["createur_id"],
            ["utilisateur.id"],
            name=op.f("fk_demande_education_createur_id_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["decide_par"],
            ["utilisateur.id"],
            name=op.f("fk_demande_education_decide_par_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_demande_education_sequence_id_sequence"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_demande_education")),
    )
    op.create_table(
        "demande_retrait",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("qui", sa.String(length=20), nullable=False),
        sa.Column("moment", sa.String(length=100), nullable=True),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("cle_piece_identite", sa.String(length=500), nullable=True),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'a_decider'"),
            nullable=False,
        ),
        sa.Column("decide_par", sa.Uuid(), nullable=True),
        sa.Column("decide_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "qui IN ('personne', 'proche', 'mandataire')",
            name=op.f("ck_demande_retrait_qui_valide"),
        ),
        sa.CheckConstraint(
            "statut = 'a_decider' OR (decide_par IS NOT NULL AND decide_le IS NOT NULL)",
            name=op.f("ck_demande_retrait_decision_tracee"),
        ),
        sa.CheckConstraint(
            "statut IN ('a_decider', 'retiree', 'retablie')",
            name=op.f("ck_demande_retrait_statut_valide"),
        ),
        sa.ForeignKeyConstraint(
            ["decide_par"],
            ["utilisateur.id"],
            name=op.f("fk_demande_retrait_decide_par_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_demande_retrait_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_demande_retrait")),
    )
    op.create_table(
        "favori",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("utilisateur_id", sa.Uuid(), nullable=False),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_favori_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["utilisateur_id"],
            ["utilisateur.id"],
            name=op.f("fk_favori_utilisateur_id_utilisateur"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_favori")),
        sa.UniqueConstraint(
            "utilisateur_id",
            "sequence_id",
            name=op.f("uq_favori_utilisateur_id_sequence_id"),
        ),
    )
    op.create_table(
        "licence",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("numero", sa.String(length=14), nullable=False),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("createur_id", sa.Uuid(), nullable=False),
        sa.Column("usage", sa.String(length=20), nullable=False),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'en_attente'"),
            nullable=False,
        ),
        sa.Column("prix_millimes", sa.BigInteger(), nullable=False),
        sa.Column("part_archiveur_millimes", sa.BigInteger(), nullable=False),
        sa.Column("part_eterna_millimes", sa.BigInteger(), nullable=False),
        sa.Column("debut", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fin", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "territoire",
            sa.String(length=100),
            server_default=sa.text("'monde'"),
            nullable=False,
        ),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "numero ~ '^ETR-[0-9]{4}-[0-9]{5}$'", name=op.f("ck_licence_numero_format")
        ),
        sa.CheckConstraint(
            "statut IN ('en_attente', 'active', 'expiree', 'annulee')",
            name=op.f("ck_licence_statut_valide"),
        ),
        sa.CheckConstraint(
            "usage IN ('documentaire', 'education', 'reseaux')",
            name=op.f("ck_licence_usage_valide"),
        ),
        sa.CheckConstraint(
            "fin IS NULL OR fin > debut", name=op.f("ck_licence_periode_ordonnee")
        ),
        sa.CheckConstraint(
            "part_archiveur_millimes + part_eterna_millimes = prix_millimes",
            name=op.f("ck_licence_parts_egales_prix"),
        ),
        sa.CheckConstraint(
            "prix_millimes >= 0 AND part_archiveur_millimes >= 0 AND part_eterna_millimes >= 0",
            name=op.f("ck_licence_montants_positifs"),
        ),
        sa.ForeignKeyConstraint(
            ["createur_id"],
            ["utilisateur.id"],
            name=op.f("fk_licence_createur_id_utilisateur"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_licence_sequence_id_sequence"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_licence")),
        sa.UniqueConstraint("numero", name=op.f("uq_licence_numero")),
    )
    op.create_table(
        "segment",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("debut_s", sa.Float(), nullable=False),
        sa.Column("fin_s", sa.Float(), nullable=False),
        sa.Column("texte", sa.Text(), nullable=False),
        sa.Column("langue", sa.String(length=10), nullable=True),
        sa.Column("confiance", sa.Float(), nullable=True),
        sa.Column(
            "mots_incertains",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("vecteur", Vector(768), nullable=True),
        sa.CheckConstraint(
            "fin_s >= debut_s", name=op.f("ck_segment_bornes_ordonnees")
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_segment_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_segment")),
    )
    op.create_table(
        "signalement",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(length=50), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column(
            "statut",
            sa.String(length=20),
            server_default=sa.text("'ouvert'"),
            nullable=False,
        ),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "statut IN ('ouvert', 'traite', 'rejete')",
            name=op.f("ck_signalement_statut_valide"),
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_signalement_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_signalement")),
    )
    op.create_table(
        "sous_titre",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("sequence_id", sa.Uuid(), nullable=False),
        sa.Column("langue", sa.String(length=10), nullable=False),
        sa.Column("debut_s", sa.Float(), nullable=False),
        sa.Column("fin_s", sa.Float(), nullable=False),
        sa.Column("texte", sa.Text(), nullable=False),
        sa.Column(
            "a_verifier", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.Column(
            "relu", sa.Boolean(), server_default=sa.text("false"), nullable=False
        ),
        sa.CheckConstraint(
            "fin_s >= debut_s", name=op.f("ck_sous_titre_bornes_ordonnees")
        ),
        sa.ForeignKeyConstraint(
            ["sequence_id"],
            ["sequence.id"],
            name=op.f("fk_sous_titre_sequence_id_sequence"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_sous_titre")),
    )
    op.create_table(
        "paiement",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("licence_id", sa.Uuid(), nullable=False),
        sa.Column("moyen", sa.String(length=30), nullable=False),
        sa.Column("montant_millimes", sa.BigInteger(), nullable=False),
        sa.Column(
            "simule", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.Column(
            "cree_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "montant_millimes >= 0", name=op.f("ck_paiement_montant_positif")
        ),
        sa.ForeignKeyConstraint(
            ["licence_id"],
            ["licence.id"],
            name=op.f("fk_paiement_licence_id_licence"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_paiement")),
    )
    op.create_table(
        "facture",
        sa.Column(
            "id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False
        ),
        sa.Column("numero", sa.String(length=30), nullable=False),
        sa.Column("licence_id", sa.Uuid(), nullable=False),
        sa.Column("paiement_id", sa.Uuid(), nullable=True),
        sa.Column("montant_millimes", sa.BigInteger(), nullable=False),
        sa.Column("cle_document", sa.String(length=500), nullable=True),
        sa.Column(
            "emise_le",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "montant_millimes >= 0", name=op.f("ck_facture_montant_positif")
        ),
        sa.ForeignKeyConstraint(
            ["licence_id"],
            ["licence.id"],
            name=op.f("fk_facture_licence_id_licence"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["paiement_id"],
            ["paiement.id"],
            name=op.f("fk_facture_paiement_id_paiement"),
            ondelete="RESTRICT",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_facture")),
        sa.UniqueConstraint("numero", name=op.f("uq_facture_numero")),
    )
    op.create_index(op.f("ix_journal_action"), "journal", ["action"], unique=False)
    op.create_index(
        op.f("ix_archive_proprietaire_id"), "archive", ["proprietaire_id"], unique=False
    )
    op.create_index(
        op.f("ix_session_utilisateur_id"), "session", ["utilisateur_id"], unique=False
    )
    op.create_index(
        op.f("ix_attestation_archive_id"), "attestation", ["archive_id"], unique=False
    )
    op.create_index(
        op.f("ix_attestation_signataire_id"),
        "attestation",
        ["signataire_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_sequence_archive_id"), "sequence", ["archive_id"], unique=False
    )
    op.create_index(
        op.f("ix_tache_preparation_archive_id"),
        "tache_preparation",
        ["archive_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_accord_personne_sequence_id"),
        "accord_personne",
        ["sequence_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_demande_education_createur_id"),
        "demande_education",
        ["createur_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_demande_education_sequence_id"),
        "demande_education",
        ["sequence_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_demande_retrait_sequence_id"),
        "demande_retrait",
        ["sequence_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_favori_sequence_id"), "favori", ["sequence_id"], unique=False
    )
    op.create_index(
        op.f("ix_favori_utilisateur_id"), "favori", ["utilisateur_id"], unique=False
    )
    op.create_index(
        op.f("ix_licence_createur_id"), "licence", ["createur_id"], unique=False
    )
    op.create_index(
        op.f("ix_licence_sequence_id"), "licence", ["sequence_id"], unique=False
    )
    op.create_index(
        op.f("ix_segment_sequence_id"), "segment", ["sequence_id"], unique=False
    )
    op.create_index(
        "ix_segment_vecteur_hnsw",
        "segment",
        ["vecteur"],
        unique=False,
        postgresql_using="hnsw",
        postgresql_ops={"vecteur": "vector_cosine_ops"},
    )
    op.create_index(
        op.f("ix_signalement_sequence_id"), "signalement", ["sequence_id"], unique=False
    )
    op.create_index(
        op.f("ix_sous_titre_sequence_id"), "sous_titre", ["sequence_id"], unique=False
    )
    op.create_index(
        op.f("ix_paiement_licence_id"), "paiement", ["licence_id"], unique=False
    )
    op.create_index(
        op.f("ix_facture_licence_id"), "facture", ["licence_id"], unique=False
    )

    op.execute(VUE_SEQUENCES_VISIBLES)
    op.execute(FONCTION_JOURNAL_IMMUABLE)
    op.execute(DECLENCHEUR_JOURNAL_IMMUABLE)


def downgrade() -> None:
    op.execute("DROP VIEW IF EXISTS sequences_visibles")
    op.execute("DROP TRIGGER IF EXISTS journal_immuable ON journal")
    op.execute("DROP FUNCTION IF EXISTS journal_interdire_modification()")
    # Les index tombent avec leur table.
    op.drop_table("facture")
    op.drop_table("paiement")
    op.drop_table("sous_titre")
    op.drop_table("signalement")
    op.drop_table("segment")
    op.drop_table("licence")
    op.drop_table("favori")
    op.drop_table("demande_retrait")
    op.drop_table("demande_education")
    op.drop_table("accord_personne")
    op.drop_table("tache_preparation")
    op.drop_table("sequence")
    op.drop_table("attestation")
    op.drop_table("session")
    op.drop_table("archive")
    op.drop_table("utilisateur")
    op.drop_table("journal")

    # L'extension « vector » est laissée en place : elle est aussi créée par
    # infra/db/init.sql et sa suppression demande des droits de superutilisateur.
