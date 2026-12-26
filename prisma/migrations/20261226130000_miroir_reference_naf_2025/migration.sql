-- Miroir de la migration Flyway dataspace V210 (SEPT #2402) : élargissement de
-- reference.naf.intitule_long à varchar(200), certains intitulés NAF 2025 font
-- 152 caractères. Les 747 sous-classes NAF 2025 sont insérées par V210 en prod ;
-- le snapshot dataspace_integration ne contient que la structure, pas les données.
-- Cette migration ne sert qu'aux bases locales / de test (MIN ne migre plus le
-- schéma reference en prod, c'est V210 qui s'y applique).
ALTER TABLE reference.naf ALTER COLUMN intitule_long TYPE character varying(200);
