-- Miroir de la migration Flyway dataspace V209 (SEPT #2015) : suppression de la
-- vue de compatibilité main.activites_coop (V144, sur coop.activites) et de sa
-- dérivée llm.activites_coop. MIN lit désormais coop.activites directement.
-- Cette migration ne sert qu'aux bases locales / de test (MIN ne migre plus le
-- schéma main en prod, c'est V209 qui s'y applique) ; rejouable une fois le
-- snapshot dataspace_integration régénéré.
-- Le snapshot dataspace_integration la crée encore comme TABLE (forme d'avant
-- V144), une base dataspace locale l'a comme VUE : on supprime l'une ou l'autre.
-- Pas de CASCADE : sur une base dataspace locale où V208 (suppression de
-- Metabase) n'est pas encore passée, des vues dataviz.* en dépendent ; c'est
-- V208 qui les traite, la
-- migration échoue alors explicitement au lieu de les supprimer en silence.
-- Un seul bloc DO : en cas d'échec, rien n'est supprimé (llm compris).
DO $$
BEGIN
  DROP VIEW IF EXISTS llm.activites_coop;
  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'main' AND c.relname = 'activites_coop' AND c.relkind = 'v'
  ) THEN
    DROP VIEW main.activites_coop;
  ELSE
    DROP TABLE IF EXISTS main.activites_coop;
  END IF;
END $$;
