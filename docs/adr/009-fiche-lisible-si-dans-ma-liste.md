# ADR-009 : Une fiche que je peux lire est une fiche de ma liste

**Date** : 2026-12-16
**Statut** : Accepté
**Décideurs** : PO
**Périmètre** : min
**Tickets / MR** : #2446

## Contexte

Pour chaque rôle, MIN présente des listes (structures, aidants, postes de conseiller numérique, lieux d'inclusion, gouvernances) et, pour chaque élément, une fiche. Chaque liste a un périmètre défini par rôle. Qui peut ouvrir une fiche, en revanche, n'était écrit nulle part comme une règle unique : il faut une règle simple, énoncée une fois, que l'on puisse lire, tester et appliquer de la même façon aux fiches, aux exports, au tableau de bord et aux statistiques.

Pour les lieux, la règle existe : un lieu de ma liste est un lieu que je peux modifier ([MIN-ADR-008](008-lieux-visibles-donc-modifiables.md)).

Deux périmètres restaient à fixer :

- celui d'une structure co-porteuse de la gouvernance d'un département et simple membre de celle d'un autre. Pour les lieux, seul le co-portage élargit le périmètre (#2092) ; la question se posait pour les structures, les aidants, les postes, le tableau de bord et les statistiques ;
- celui de la page Membres d'une gouvernance, validé par le PO le 19/11/2026.

Les trois décisions ci-dessous forment une seule règle de lecture : la première l'énonce, les deux autres fixent les périmètres qu'elle utilise.

## Décision

**Lire une fiche, c'est la trouver dans sa liste.**

### 1. Lecture = liste

Un utilisateur lit la fiche d'une structure, d'un aidant, d'un poste de conseiller numérique, d'une gouvernance ou d'un lieu d'inclusion si cette fiche figure dans la liste correspondante pour son rôle.

- **Refus par défaut** : une fiche hors de son périmètre affiche la page « accès non autorisé » (erreur 403). Un périmètre vide donne une liste vide et ne permet de lire aucune fiche.
- **Écrire implique lire** : ce qu'un utilisateur peut modifier, il peut le lire.
- **Exporter = lire** : un export ne contient que ce que l'utilisateur peut lire.
- **Fiches structure et aidant** : lisibles si elles figurent dans la liste, **ou** si l'utilisateur peut déjà les modifier. Cette décision ne retire aucun droit de modification existant.
- **Lieux** : règle de [MIN-ADR-008](008-lieux-visibles-donc-modifiables.md), inchangée (un lieu visible dans ma liste est modifiable).
- **Gouvernances** : le périmètre de la page Membres est fixé par la décision 3 ; le reste de la gouvernance (accueil, feuilles de route, actions, budgets) n'est pas tranché (point P2).

Liste des structures, aidants et postes, par rôle (décision 2 comprise) :

| Rôle                                          | Ma liste                                                                                                                                                                                                                |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrateur dispositif                     | tout                                                                                                                                                                                                                    |
| Gestionnaire région                           | sa région                                                                                                                                                                                                               |
| Gestionnaire département                      | son département                                                                                                                                                                                                         |
| Gestionnaire structure, structure co-porteuse | sa structure et les départements dont elle co-porte la gouvernance                                                                                                                                                      |
| Gestionnaire structure, autre cas             | sa structure                                                                                                                                                                                                            |
| Gestionnaire de groupement                    | hub : son territoire ; grand réseau : ses structures ([DS-ADR-005](https://gitlab.com/incubateur-territoires/startups/data-space-societe-numerique/scripts/-/blob/main/docs/adr/005-groupement-objet-de-l-entrepot.md)) |

### 2. Périmètre d'une structure co-porteuse

Le gestionnaire d'une structure co-porteuse d'une gouvernance voit **sa structure et tout le département qu'elle co-porte** : structures, aidants, postes, comme pour les lieux (#2092).

Les départements où sa structure n'est que **simple membre** de la gouvernance ne font pas partie de son périmètre : ni dans les listes, ni dans les fiches, ni dans les exports, ni dans le tableau de bord, ni dans les statistiques.

### 3. Page Membres d'une gouvernance

| Rôle                      | Gouvernances dont la page Membres est lisible                   |
| ------------------------- | --------------------------------------------------------------- |
| Administrateur dispositif | toutes                                                          |
| Gestionnaire département  | celle de son département                                        |
| Gestionnaire structure    | celles dont sa structure est membre confirmé, co-porteur ou non |
| Gestionnaire région       | celles des départements de sa région                            |
| Autres rôles              | aucune                                                          |

## Alternatives envisagées

- **Une règle par écran** : chaque fiche, chaque export garde sa propre définition du périmètre ; elles finissent par diverger de la liste, et aucune ne se lit d'un coup d'œil.
- **Co-porteuse : périmètre étendu à tous les départements où elle est membre** : un simple membre ne gère rien dans la gouvernance de ce département, et les lieux suivent déjà la règle du co-portage seul.
- **Fiches structure et aidant lisibles seulement si elles sont dans la liste** : un utilisateur perdrait la lecture d'une structure ou d'un aidant qu'il peut modifier, ce qui contredit « écrire implique lire » ou obligerait à retirer des droits de modification.

## Conséquences

- La lecture d'une fiche, la liste et l'export reposent sur la même définition du périmètre pour chaque rôle, pour que les trois ne puissent pas diverger, comme pour les lieux (MIN-ADR-008). Chaque règle est protégée par un test.
- La décision 2 sera livrée avec le lot 1 de #2446 ; elle s'applique aussi au tableau de bord et aux statistiques.
- Documentation de référence à mettre à jour : `docs/reference/postes-conseiller-numerique.md` (filtrage par territoire) ; côté dataspace, les règles de cycle de vie des lieux et des personnes, qui doivent renvoyer à cet ADR.
- **Signal de réexamen** : un rôle qui doit lire une fiche absente de sa liste, ou l'inverse ; une décision sur l'un des points ci-dessous qui change la règle de lecture.

## Points hors décision

Ces points ne sont pas tranchés. Ils feront l'objet de décisions séparées.

- **P1. « Voir ⇒ modifier » au-delà des lieux** : étendre la règle de MIN-ADR-008 aux structures et aux aidants. Dans la gouvernance, les feuilles de route, les actions et les financements resteraient soumis aux droits de la structure dans la gouvernance. Ticket et ADR séparés.
- **P2. Reste de la gouvernance** : l'accueil, les feuilles de route, les actions et les budgets suivent-ils le tableau de la décision 3 ?
- **P3. Nom et adresse d'une structure** : réservés aux administrateurs ?
- **P4. Filtre géographique d'une structure co-porteuse de plusieurs départements** : l'ouvrir comme pour un gestionnaire région ? En discussion (#2457) ; d'ici là, la règle actuelle s'applique.
