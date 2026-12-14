/*
  Warnings:

  - You are about to drop the `CategoryRecord` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "AreaKind" AS ENUM ('BOUNDARY', 'WARD', 'SUB_AREA');

-- CreateEnum
CREATE TYPE "MentorStatus" AS ENUM ('PENDING', 'APPROVED', 'PAUSED');

-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'MATCHED', 'CLOSED');

-- CreateEnum
CREATE TYPE "GigaCategory" AS ENUM ('PRIMARY_PUPIL', 'SECONDARY_STUDENT', 'TERTIARY_STUDENT', 'GRADUATE', 'PUBLIC_EMPLOYEE', 'PRIVATE_EMPLOYEE', 'BUSINESS_OWNER', 'ARTISAN', 'SCHOOL', 'ASSOCIATION');

-- AlterEnum
ALTER TYPE "AdminRole" ADD VALUE 'ZUMUNTA';

-- AlterEnum
ALTER TYPE "InstitutionKind" ADD VALUE 'LANDMARK';

-- DropForeignKey
ALTER TABLE "CategoryRecord" DROP CONSTRAINT "CategoryRecord_personId_fkey";

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "capacity" INTEGER,
ADD COLUMN     "registration" BOOLEAN NOT NULL DEFAULT false;

-- DropTable
DROP TABLE "CategoryRecord";

-- DropEnum
DROP TYPE "PersonCategory";

-- CreateTable
CREATE TABLE "EventRegistration" (
    "id" UUID NOT NULL,
    "postId" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "cancelledAt" TIMESTAMPTZ(3),
    "attendedAt" TIMESTAMPTZ(3),
    "checkedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EventRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GalleryPhoto" (
    "id" UUID NOT NULL,
    "captionEn" VARCHAR(300) NOT NULL,
    "captionHa" VARCHAR(300) NOT NULL,
    "taken" VARCHAR(60),
    "credit" VARCHAR(160),
    "consent" BOOLEAN NOT NULL DEFAULT false,
    "videoUrl" VARCHAR(200),
    "banner" BOOLEAN NOT NULL DEFAULT false,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "large" BYTEA NOT NULL,
    "small" BYTEA NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "GalleryPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MapArea" (
    "id" UUID NOT NULL,
    "kind" "AreaKind" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "points" JSONB NOT NULL,
    "source" VARCHAR(300),
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MapArea_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Mentor" (
    "id" UUID NOT NULL,
    "membershipId" UUID,
    "fullName" VARCHAR(120) NOT NULL,
    "gender" "Gender" NOT NULL,
    "phone" VARCHAR(20) NOT NULL,
    "email" VARCHAR(254),
    "field" VARCHAR(40) NOT NULL,
    "occupation" VARCHAR(160) NOT NULL,
    "about" VARCHAR(1000),
    "capacity" INTEGER NOT NULL DEFAULT 2,
    "consentAt" TIMESTAMPTZ(3) NOT NULL,
    "status" "MentorStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mentor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MentorRequest" (
    "id" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "field" VARCHAR(40) NOT NULL,
    "goal" VARCHAR(1000) NOT NULL,
    "status" "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "mentorId" UUID,
    "matchedById" UUID,
    "matchedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MentorRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GigaBatch" (
    "id" UUID NOT NULL,
    "category" "GigaCategory" NOT NULL,
    "fileName" VARCHAR(200) NOT NULL,
    "headers" JSONB NOT NULL,
    "rows" JSONB,
    "importedAt" TIMESTAMPTZ(3),
    "summary" VARCHAR(300),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GigaBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GigaRecord" (
    "id" UUID NOT NULL,
    "batchId" UUID NOT NULL,
    "category" "GigaCategory" NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "dateOfBirth" DATE,
    "phone" VARCHAR(20),
    "data" JSONB NOT NULL,
    "fingerprint" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GigaRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EventRegistration_postId_membershipId_key" ON "EventRegistration"("postId", "membershipId");

-- CreateIndex
CREATE UNIQUE INDEX "MapArea_name_key" ON "MapArea"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Mentor_membershipId_key" ON "Mentor"("membershipId");

-- CreateIndex
CREATE INDEX "MentorRequest_status_idx" ON "MentorRequest"("status");

-- CreateIndex
CREATE UNIQUE INDEX "GigaRecord_fingerprint_key" ON "GigaRecord"("fingerprint");

-- CreateIndex
CREATE INDEX "GigaRecord_category_name_idx" ON "GigaRecord"("category", "name");

-- CreateIndex
CREATE INDEX "GigaRecord_phone_idx" ON "GigaRecord"("phone");

-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EventRegistration" ADD CONSTRAINT "EventRegistration_checkedById_fkey" FOREIGN KEY ("checkedById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mentor" ADD CONSTRAINT "Mentor_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MentorRequest" ADD CONSTRAINT "MentorRequest_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MentorRequest" ADD CONSTRAINT "MentorRequest_mentorId_fkey" FOREIGN KEY ("mentorId") REFERENCES "Mentor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MentorRequest" ADD CONSTRAINT "MentorRequest_matchedById_fkey" FOREIGN KEY ("matchedById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GigaBatch" ADD CONSTRAINT "GigaBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GigaRecord" ADD CONSTRAINT "GigaRecord_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "GigaBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------- Hand-written rules ----------

ALTER TABLE "GalleryPhoto" ADD CONSTRAINT "photo_consent_before_publish" CHECK ("status" <> 'PUBLISHED' OR "consent");
CREATE UNIQUE INDEX "photo_one_banner" ON "GalleryPhoto" ("banner") WHERE "banner";
ALTER TABLE "Post" ADD CONSTRAINT "post_capacity_positive" CHECK ("capacity" IS NULL OR "capacity" > 0);
ALTER TABLE "Mentor" ADD CONSTRAINT "mentor_capacity_range" CHECK ("capacity" BETWEEN 1 AND 20);
ALTER TABLE "MentorRequest" ADD CONSTRAINT "request_matched_complete" CHECK ("status" <> 'MATCHED' OR ("mentorId" IS NOT NULL AND "matchedAt" IS NOT NULL));
-- One waiting request per member.
CREATE UNIQUE INDEX "request_one_open" ON "MentorRequest" ("membershipId") WHERE "status" = 'OPEN';
