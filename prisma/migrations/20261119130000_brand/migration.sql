ALTER TABLE "PlatformSetting" ALTER COLUMN "companyName" SET DEFAULT 'FOVорит';
UPDATE "PlatformSetting" SET "companyName" = 'FOVорит' WHERE "companyName" = 'НАДО';
