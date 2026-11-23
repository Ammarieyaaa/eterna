# Traductions à relire

Ces fichiers (derja tunisienne, créole haïtien, wolof) ont été écrits avec l'aide d'une IA
pendant PX-02 et n'ont pas été relus par des locuteurs. Ils ne sont pas chargés par le site
(voir `src/lib/i18n.ts`).

Pour remettre une langue en ligne :

1. la faire relire et compléter par des locuteurs, crédités ;
2. lui donner exactement les mêmes clés que `../fr.json` (le test `src/app/i18n.test.ts` le vérifie) ;
3. l'ajouter à `LOCALES` et à `NOMS_LANGUES` dans `src/lib/i18n.ts` (et à `RTL_LOCALES` pour la derja).
