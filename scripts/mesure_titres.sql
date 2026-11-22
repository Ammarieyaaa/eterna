-- M-05 : proposition de l'IA (gardée au journal) face à la version signée, en CSV.
-- Lecture seule. Dernière proposition de chaque séquence publiée.
COPY (
  WITH derniere AS (
    SELECT DISTINCT ON (p ->> 'sequence_id') p
    FROM journal j,
         jsonb_array_elements(COALESCE(j.details -> 'propositions', '[]'::jsonb)) AS p
    WHERE j.action = 'titres_proposes'
    ORDER BY p ->> 'sequence_id', j.id DESC
  )
  SELECT s.id AS sequence_id,
         d.p ->> 'par_ia' AS par_ia,
         d.p ->> 'titre' AS titre_propose,
         s.titre AS titre_valide,
         d.p ->> 'description' AS description_proposee,
         s.description AS description_validee
  FROM sequence s
  LEFT JOIN derniere d ON d.p ->> 'sequence_id' = s.id::text
  WHERE s.statut = 'publiee'
) TO STDOUT WITH CSV HEADER;
