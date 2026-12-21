# Super admin

> **Statut** : vivant · **Public** : tech · **Mis à jour** : 2026-12-21 · **Tickets** : —

## Ce qu'est un super admin

Un super admin est un utilisateur qui a **la capacité de changer de rôle**, puis de territoire ou de structure, pour voir et utiliser MIN comme un autre profil (gestionnaire département, région, groupement ou structure).

Il **n'a aucun droit supplémentaire sur les données**. Les données visibles et les actions possibles dépendent uniquement du rôle courant et de ses scopes (`resoudreContexte`). Un super admin passé en gestionnaire structure a exactement les droits d'un gestionnaire structure.

Le super admin est indépendant du rôle : c'est un booléen, `min.utilisateur.is_super_admin` (`isSuperAdmin` dans le domaine). Un `administrateur_dispositif` n'est pas forcément super admin, et un super admin peut avoir n'importe quel rôle courant.

Aucun écran ne permet de l'attribuer : il se positionne directement en base. Les invitations créent toujours des utilisateurs non super admin.

## Ce que le booléen débloque

| Capacité               | Règle du domaine (`src/domain/Utilisateur.ts`) | Commande                | Sélecteur du menu utilisateur                                    |
| ---------------------- | ---------------------------------------------- | ----------------------- | ---------------------------------------------------------------- |
| Changer de rôle        | `changerRole()`                                | `ChangerMonRole`        | « Rôle »                                                         |
| Changer de département | `changerDepartement()`                         | `ChangerMonDepartement` | « Département », si le rôle courant est gestionnaire département |
| Changer de région      | `changerRegion()`                              | `ChangerMaRegion`       | « Région », si le rôle courant est gestionnaire région           |
| Changer de groupement  | `changerGroupement()`                          | `ChangerMonGroupement`  | « Groupement », si le rôle courant est gestionnaire groupement   |
| Changer de structure   | `changerStructure()`                           | `ChangerMaStructure`    | « Structure », si le rôle courant est gestionnaire structure     |

Pour un utilisateur non super admin, chaque règle renvoie une erreur `utilisateurNonAutoriseAChanger…`.

Les sélecteurs se trouvent dans le menu utilisateur de l'en-tête (`MenuUtilisateur`), accessible depuis toutes les pages connectées. Leur affichage dépend de `peutChangerDeRole`, qui vaut `isSuperAdmin` (`sessionUtilisateurPresenter`).

## Le changement est écrit en base

Changer de rôle, de département, de région, de groupement ou de structure **écrase les colonnes de `min.utilisateur`** (`role`, `departement_code`, `structure_id`…). Il n'existe pas de rôle « simulé » distinct du rôle réel, et les valeurs d'origine ne sont conservées nulle part.

Conséquences :

- un super admin passé en gestionnaire structure **n'est plus `administrateur_dispositif` en base** ; seul le booléen lui permet de revenir à son rôle d'origine ;
- on ne peut donc pas remplacer le booléen par « est `administrateur_dispositif` » sans séparer d'abord le rôle réel du rôle courant.

## Anomalie connue

Le sélecteur « Département » s'affiche pour **tout** gestionnaire département, même non super admin : sa condition d'affichage ne vérifie que le rôle (`MenuUtilisateur.tsx`), alors que les autres sélecteurs vérifient `peutChangerDeRole`. Pour un non super admin, le changement est refusé par le domaine sans aucun message. Le défaut est purement visuel : le domaine bloque bien le changement.
