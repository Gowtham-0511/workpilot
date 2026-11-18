-- AlterTable
ALTER TABLE "Client" ADD COLUMN     "customFields" JSONB NOT NULL DEFAULT '[]';
