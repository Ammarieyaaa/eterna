# Paiement Flouci

Flouci est le moyen de paiement par défaut. Le créateur est redirigé vers la page de
paiement **hébergée par Flouci** (carte bancaire, e-DINAR, application Flouci) : aucun
numéro de carte ne passe par Eterna. La licence n'est activée qu'après la vérification du
paiement auprès de Flouci (`verify_payment` : `SUCCESS`, bon montant, bonne licence).

Sans clés Flouci, le paiement Flouci reste simulé, comme la carte, e-DINAR et PayPal
(tickets PX-03 et PX-04 pour les rendre réels).

## Obtenir les clés de test

C'est à une personne de l'équipe de créer le compte développeur, avec ses propres
identifiants.

1. Créer un compte sur <https://app.flouci.com> (voir « Create an Account » dans
   <https://docs.flouci.com>).
2. Chaque compte développeur a une application **TEST APP** : copier sa `PUBLIC_KEY` et
   sa `PRIVATE_KEY`.
3. Les mettre dans `.env` (jamais dans le dépôt) :

   ```env
   FLOUCI_CLE_PUBLIQUE=…
   FLOUCI_CLE_PRIVEE=…
   FLOUCI_MODE_TEST=true
   URL_INTERFACE=http://localhost:3000
   ```

4. Relancer l'API : `docker compose up -d api`.

## Payer en mode test

Cartes de test données par Flouci (<https://docs.flouci.com/essentials/testing>) :

| Carte | Cas | Numéro | Expiration | CVV |
|---|---|---|---|---|
| Visa | Paiement réussi | 4509 2111 1111 1119 | 12/26 | 748 |
| Mastercard | Paiement réussi | 5440 2127 1111 1110 | 12/26 | 665 |
| Mastercard | Paiement refusé | 5471 2511 1111 1116 | 11/23 | 858 |

En mode test, aucune somme réelle n'est prélevée. L'écran l'annonce : « Paiement par
Flouci, en mode test ». Flouci garde le statut d'un paiement de test 20 minutes.

## Passer en production

Remplacer les clés par celles de l'application de production et mettre
`FLOUCI_MODE_TEST=false`. Sur la VM, renseigner aussi `URL_INTERFACE=https://<domaine>`
et `FLOUCI_WEBHOOK=https://<domaine>/api/paiements/flouci/webhook` : Flouci prévient alors
l'API même si le créateur ferme l'onglet avant de revenir. La signature
`X-Flouci-Signature` est vérifiée, puis le paiement est confirmé par `verify_payment`.
