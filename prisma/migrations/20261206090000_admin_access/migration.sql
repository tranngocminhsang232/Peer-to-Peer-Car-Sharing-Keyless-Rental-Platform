ALTER TABLE "users" ADD COLUMN "is_admin" BOOLEAN NOT NULL DEFAULT false;
UPDATE "users" SET "is_admin" = true WHERE "id" = '00000000-0000-0000-0000-000000000099' AND "email_normalized" = 'admin@carsharing.local';
