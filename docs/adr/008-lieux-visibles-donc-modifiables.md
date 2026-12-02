# ADR-008 : Un lieu que je vois dans ma liste est un lieu que je peux modifier

**Date** : 2026-12-02
**Statut** : Accepté
**Décideurs** : équipe MIN
**Périmètre** : min
**Tickets / MR** : #1716, #2092, #2226, #2372, #2371

## Contexte

Depuis l'ouverture de la gestion des lieux à tous les rôles (#1716), puis les droits des co-porteurs (#2092), le périmètre de modification d'un lieu d'inclusion est, pour chaque rôle, celui de sa liste des lieux. Aucun document ne l'écrivait.

| Rôle                     | Lieux de sa liste                                                                | Lieux qu'il peut modifier |
| ------------------------ | -------------------------------------------------------------------------------- | ------------------------- |
| Administrateur           | tous                                                                             | tous                      |
| Gestionnaire région      | ceux de sa région                                                                | les mêmes                 |
| Gestionnaire département | ceux de son département                                                          | les mêmes                 |
| Gestionnaire structure   | ceux de sa structure, et ceux des départements dont elle co-porte la gouvernance | les mêmes                 |

La création d'un lieu n'est limitée par aucun périmètre (#2226).

L'espace groupement (#2372) ajoute deux rôles de fait : le hub, dont la liste contient les lieux de son territoire, et le grand réseau, dont la liste contient les lieux où travaillent les salariés de ses structures. La première version de l'espace était en lecture seule, ce qui en faisait la seule exception à cette règle.

## Décision

**Pour les lieux d'inclusion, le périmètre de modification est celui de la liste, pour tous les rôles, groupements compris.**

- Un lieu de ma liste, actif ou archivé, est modifiable et supprimable par moi. Un lieu hors de ma liste ne l'est pas.
- Pour un gestionnaire de groupement, le contrôle utilise la requête de la liste elle-même (`buildLieuxDansScopeCte` avec `Contexte.scopeLieux()`) : les deux ne peuvent pas diverger.
- La création reste ouverte à tous (#2226).
- La règle vaut pour les lieux seulement. Les structures, les aidants, les postes et les gouvernances gardent leurs propres règles : un gestionnaire de région voit toutes les structures de sa région mais ne modifie que celles des gouvernances qu'il co-porte, et l'espace groupement reste en lecture seule sur ces objets.

## Alternatives envisagées

- **Garder les groupements en lecture seule sur les lieux** : une exception à une règle suivie par tous les autres rôles, sans motif propre aux lieux.
- **Étendre la règle à toutes les notions** (structures, aidants, postes) : leurs droits reposent sur d'autres critères (structure de rattachement, gouvernance) ; ce serait une autre décision.

## Conséquences

- Les actions sur un lieu (création, modification, visibilité sur la cartographie, suppression) sont ouvertes aux gestionnaires de groupement ; leurs autres actions restent refusées côté serveur.
- `LieuInclusion.peutEtreModifiePar` reçoit `estDansLePerimetreDuGroupement`, calculé par `PrismaLieuxDeLaStructureLoader.estDansLaListe`.
- Les rôles région, département et structure calculent leurs droits dans le domaine, et leur liste en SQL : deux écritures d'une même règle. `src/gateways/shared/lieuxDansScope.test.ts` vérifie la concordance pour les structures et les grands réseaux.
- **Signal de réexamen** : un rôle dont on veut qu'il voie des lieux sans pouvoir les modifier, ou l'inverse.
