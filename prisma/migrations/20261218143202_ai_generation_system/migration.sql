-- CreateEnum
CREATE TYPE "AIGenerationKind" AS ENUM ('CARD_CONCEPT', 'BACKGROUND_IMAGE');

-- CreateEnum
CREATE TYPE "CardAssetKind" AS ENUM ('PERSONAL_PHOTO', 'AI_BACKGROUND');

-- AlterTable
ALTER TABLE "ai_generations" ADD COLUMN     "kind" "AIGenerationKind" NOT NULL DEFAULT 'BACKGROUND_IMAGE',
ADD COLUMN     "output" JSONB,
ADD COLUMN     "requestHash" TEXT,
ADD COLUMN     "startedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "card_assets" (
    "id" TEXT NOT NULL,
    "kind" "CardAssetKind" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "analysis" JSONB,
    "cardId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "card_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reference_images" (
    "id" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "categories" TEXT[],
    "styles" TEXT[],
    "analysis" JSONB,
    "analysisModel" TEXT,
    "analysisStatus" "GenerationStatus" NOT NULL DEFAULT 'PENDING',
    "analysisError" TEXT,
    "analyzedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reference_images_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "card_assets_storageKey_key" ON "card_assets"("storageKey");

-- CreateIndex
CREATE INDEX "card_assets_cardId_kind_createdAt_idx" ON "card_assets"("cardId", "kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "reference_images_path_key" ON "reference_images"("path");

-- CreateIndex
CREATE INDEX "reference_images_isActive_analysisStatus_idx" ON "reference_images"("isActive", "analysisStatus");

-- CreateIndex
CREATE INDEX "ai_generations_cardId_requestHash_idx" ON "ai_generations"("cardId", "requestHash");

-- CreateIndex
CREATE INDEX "ai_generations_kind_createdAt_idx" ON "ai_generations"("kind", "createdAt");

-- AddForeignKey
ALTER TABLE "card_assets" ADD CONSTRAINT "card_assets_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "cards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
