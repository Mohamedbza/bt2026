-- Built-in rank display names in Arabic (the member app and the admin are Arabic-first).
UPDATE "RankDefinition" SET "name" = 'مجاني' WHERE "code" = 'FREE';
UPDATE "RankDefinition" SET "name" = 'برونزي' WHERE "code" = 'BRONZE';
UPDATE "RankDefinition" SET "name" = 'فضي' WHERE "code" = 'SILVER';
UPDATE "RankDefinition" SET "name" = 'ذهبي' WHERE "code" = 'GOLD';
