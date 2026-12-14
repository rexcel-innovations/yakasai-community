-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'PRESIDENT', 'SECRETARY', 'PRO', 'BOT', 'EDITORIAL_BOARD');

-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "Ward" AS ENUM ('A', 'B');

-- CreateEnum
CREATE TYPE "StudyLevel" AS ENUM ('PRE_SCHOOL', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY', 'TERTIARY', 'POSTGRADUATE');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PersonCategory" AS ENUM ('STUDENT', 'GRADUATE', 'PUBLIC_SECTOR', 'PRIVATE_SECTOR', 'BUSINESS_OWNER', 'ARTISAN');

-- CreateEnum
CREATE TYPE "PublishStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "Organisation" AS ENUM ('COMMUNITY', 'ZUMUNTA', 'YAKSA', 'YAKSA_BOT', 'Y_GIGA');

-- CreateEnum
CREATE TYPE "InstitutionKind" AS ENUM ('SCHOOL', 'QURANIC_SCHOOL', 'ISLAMIYYA', 'MOSQUE', 'CLINIC', 'MARKET');

-- CreateEnum
CREATE TYPE "SchoolType" AS ENUM ('PUBLIC', 'PRIVATE', 'COMMUNITY');

-- CreateEnum
CREATE TYPE "ProfileGroup" AS ENUM ('BUSINESS', 'SCHOLAR', 'PROFESSIONAL', 'PUBLIC_OFFICE', 'TITLE_HOLDER', 'WARD_HEAD');

-- CreateEnum
CREATE TYPE "PostKind" AS ENUM ('NEWS', 'EVENT', 'OPPORTUNITY', 'CONDOLENCE');

-- CreateEnum
CREATE TYPE "MessageKind" AS ENUM ('CONTACT', 'CORRECTION');

-- CreateTable
CREATE TABLE "AdminUser" (
    "id" UUID NOT NULL,
    "username" VARCHAR(40) NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "role" "AdminRole" NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "totpSecretEnc" TEXT,
    "totpEnabledAt" TIMESTAMPTZ(3),
    "totpLastStep" INTEGER,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failedLogins" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdminSession" (
    "tokenHash" CHAR(64) NOT NULL,
    "adminId" UUID NOT NULL,
    "mfaPassed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "AuditEvent" (
    "id" BIGSERIAL NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adminId" UUID,
    "action" VARCHAR(60) NOT NULL,
    "entityType" VARCHAR(40),
    "entityId" VARCHAR(60),
    "detail" VARCHAR(500) NOT NULL,

    CONSTRAINT "AuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Person" (
    "id" UUID NOT NULL,
    "fullName" VARCHAR(120) NOT NULL,
    "gender" "Gender" NOT NULL,
    "dateOfBirth" DATE NOT NULL,
    "bornInYakasai" BOOLEAN NOT NULL,
    "ward" "Ward" NOT NULL,
    "subArea" VARCHAR(60) NOT NULL,
    "street" VARCHAR(120) NOT NULL,
    "houseNumber" VARCHAR(30),
    "compound" VARCHAR(120),
    "phone" VARCHAR(20),
    "email" VARCHAR(254),
    "guardianName" VARCHAR(120),
    "guardianRelationship" VARCHAR(40),
    "guardianPhone" VARCHAR(20),
    "guardianEmail" VARCHAR(254),
    "dataConsentAt" TIMESTAMPTZ(3) NOT NULL,
    "guardianConsentAt" TIMESTAMPTZ(3),
    "directoryOptIn" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Person_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonPhoto" (
    "personId" UUID NOT NULL,
    "jpeg" BYTEA NOT NULL,

    CONSTRAINT "PersonPhoto_pkey" PRIMARY KEY ("personId")
);

-- CreateTable
CREATE TABLE "CategoryRecord" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "category" "PersonCategory" NOT NULL,
    "data" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CategoryRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" UUID NOT NULL,
    "personId" UUID NOT NULL,
    "reference" VARCHAR(12) NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'PENDING',
    "memberNo" VARCHAR(20),
    "level" "StudyLevel" NOT NULL,
    "school" VARCHAR(160) NOT NULL,
    "className" VARCHAR(60) NOT NULL,
    "details" JSONB NOT NULL,
    "skills" VARCHAR(300),
    "supportNeeded" VARCHAR(300),
    "volunteer" BOOLEAN NOT NULL DEFAULT false,
    "session" VARCHAR(9) NOT NULL,
    "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedById" UUID,
    "reviewedAt" TIMESTAMPTZ(3),
    "reviewNote" VARCHAR(500),
    "cardToken" VARCHAR(40),
    "activationHash" CHAR(64),
    "activationExpiresAt" TIMESTAMPTZ(3),
    "passwordHash" TEXT,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberSession" (
    "tokenHash" CHAR(64) NOT NULL,
    "membershipId" UUID NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MemberSession_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "DuesPayment" (
    "id" UUID NOT NULL,
    "membershipId" UUID NOT NULL,
    "session" VARCHAR(9) NOT NULL,
    "amountNaira" INTEGER NOT NULL,
    "receiptNo" VARCHAR(40) NOT NULL,
    "paidOn" DATE NOT NULL,
    "recordedById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DuesPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Page" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(60) NOT NULL,
    "titleEn" VARCHAR(160) NOT NULL,
    "titleHa" VARCHAR(160) NOT NULL,
    "summaryEn" VARCHAR(400) NOT NULL,
    "summaryHa" VARCHAR(400) NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "bodyHa" TEXT NOT NULL,
    "editorNotes" TEXT,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "lastReviewedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Page_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Institution" (
    "id" UUID NOT NULL,
    "kind" "InstitutionKind" NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "schoolType" "SchoolType",
    "location" VARCHAR(200),
    "contact" VARCHAR(200),
    "descriptionEn" TEXT,
    "descriptionHa" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Institution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Profile" (
    "id" UUID NOT NULL,
    "group" "ProfileGroup" NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "roleEn" VARCHAR(200) NOT NULL,
    "roleHa" VARCHAR(200) NOT NULL,
    "bioEn" TEXT,
    "bioHa" TEXT,
    "deceased" BOOLEAN NOT NULL DEFAULT false,
    "consentDate" DATE,
    "consentNote" VARCHAR(300),
    "editorNotes" TEXT,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Profile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeadershipRole" (
    "id" UUID NOT NULL,
    "organisation" "Organisation" NOT NULL,
    "holder" VARCHAR(160) NOT NULL,
    "officeEn" VARCHAR(120) NOT NULL,
    "officeHa" VARCHAR(120) NOT NULL,
    "startYear" INTEGER,
    "endYear" INTEGER,
    "noteEn" VARCHAR(300),
    "noteHa" VARCHAR(300),
    "consentDate" DATE,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LeadershipRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "organisation" "Organisation" NOT NULL,
    "titleEn" VARCHAR(160) NOT NULL,
    "titleHa" VARCHAR(160) NOT NULL,
    "summaryEn" TEXT NOT NULL,
    "summaryHa" TEXT NOT NULL,
    "year" INTEGER,
    "costNaira" BIGINT,
    "raisedNaira" BIGINT,
    "funders" VARCHAR(300),
    "beneficiaries" VARCHAR(300),
    "progress" INTEGER NOT NULL DEFAULT 0,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Post" (
    "id" UUID NOT NULL,
    "kind" "PostKind" NOT NULL,
    "organisation" "Organisation" NOT NULL DEFAULT 'COMMUNITY',
    "titleEn" VARCHAR(200) NOT NULL,
    "titleHa" VARCHAR(200) NOT NULL,
    "bodyEn" TEXT NOT NULL,
    "bodyHa" TEXT NOT NULL,
    "happensAt" TIMESTAMPTZ(3),
    "location" VARCHAR(200),
    "membersOnly" BOOLEAN NOT NULL DEFAULT false,
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "publishedAt" TIMESTAMPTZ(3),
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Post_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" UUID NOT NULL,
    "kind" "MessageKind" NOT NULL,
    "page" VARCHAR(80),
    "name" VARCHAR(120) NOT NULL,
    "contact" VARCHAR(254) NOT NULL,
    "body" VARCHAR(3000) NOT NULL,
    "handled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" VARCHAR(120) NOT NULL,
    "count" INTEGER NOT NULL,
    "windowStart" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "AdminUser_username_key" ON "AdminUser"("username");

-- CreateIndex
CREATE INDEX "AdminSession_adminId_idx" ON "AdminSession"("adminId");

-- CreateIndex
CREATE INDEX "AuditEvent_at_idx" ON "AuditEvent"("at");

-- CreateIndex
CREATE INDEX "Person_fullName_dateOfBirth_idx" ON "Person"("fullName", "dateOfBirth");

-- CreateIndex
CREATE UNIQUE INDEX "CategoryRecord_personId_category_key" ON "CategoryRecord"("personId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_personId_key" ON "Membership"("personId");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_reference_key" ON "Membership"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_memberNo_key" ON "Membership"("memberNo");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_cardToken_key" ON "Membership"("cardToken");

-- CreateIndex
CREATE INDEX "Membership_status_submittedAt_idx" ON "Membership"("status", "submittedAt");

-- CreateIndex
CREATE INDEX "Membership_level_idx" ON "Membership"("level");

-- CreateIndex
CREATE INDEX "MemberSession_membershipId_idx" ON "MemberSession"("membershipId");

-- CreateIndex
CREATE UNIQUE INDEX "DuesPayment_receiptNo_key" ON "DuesPayment"("receiptNo");

-- CreateIndex
CREATE UNIQUE INDEX "Page_slug_key" ON "Page"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Institution_kind_name_key" ON "Institution"("kind", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Profile_group_name_key" ON "Profile"("group", "name");

-- CreateIndex
CREATE INDEX "Post_status_publishedAt_idx" ON "Post"("status", "publishedAt");

-- AddForeignKey
ALTER TABLE "AdminSession" ADD CONSTRAINT "AdminSession_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditEvent" ADD CONSTRAINT "AuditEvent_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonPhoto" ADD CONSTRAINT "PersonPhoto_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryRecord" ADD CONSTRAINT "CategoryRecord_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberSession" ADD CONSTRAINT "MemberSession_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuesPayment" ADD CONSTRAINT "DuesPayment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DuesPayment" ADD CONSTRAINT "DuesPayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------- Hand-written rules ----------

CREATE SEQUENCE "member_no_seq";

-- Nobody's profile or office goes public without recorded consent.
ALTER TABLE "Profile" ADD CONSTRAINT "profile_consent_before_publish"
  CHECK ("status" <> 'PUBLISHED' OR "consentDate" IS NOT NULL);
ALTER TABLE "LeadershipRole" ADD CONSTRAINT "leadership_consent_before_publish"
  CHECK ("status" <> 'PUBLISHED' OR "consentDate" IS NOT NULL);

-- A page goes public only after a review.
ALTER TABLE "Page" ADD CONSTRAINT "page_review_before_publish"
  CHECK ("status" <> 'PUBLISHED' OR "lastReviewedAt" IS NOT NULL);

-- Anyone under 18 on the day of data consent needs guardian details and guardian consent.
ALTER TABLE "Person" ADD CONSTRAINT "person_minor_needs_guardian" CHECK (
  "dateOfBirth" <= ("dataConsentAt" AT TIME ZONE 'Africa/Lagos')::date - INTERVAL '18 years'
  OR ("guardianConsentAt" IS NOT NULL AND "guardianName" IS NOT NULL AND "guardianPhone" IS NOT NULL)
);

-- A verified member always has an ID, a card and a named verifier.
ALTER TABLE "Membership" ADD CONSTRAINT "membership_verified_complete" CHECK (
  "status" <> 'VERIFIED'
  OR ("memberNo" IS NOT NULL AND "cardToken" IS NOT NULL AND "reviewedById" IS NOT NULL AND "reviewedAt" IS NOT NULL)
);

ALTER TABLE "Project" ADD CONSTRAINT "project_progress_range" CHECK ("progress" BETWEEN 0 AND 100);
ALTER TABLE "DuesPayment" ADD CONSTRAINT "dues_positive" CHECK ("amountNaira" > 0);

-- The audit log can only grow.
CREATE FUNCTION audit_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'AuditEvent is append-only';
END $$;
CREATE TRIGGER audit_no_change BEFORE UPDATE OR DELETE ON "AuditEvent"
  FOR EACH ROW EXECUTE FUNCTION audit_append_only();
CREATE TRIGGER audit_no_truncate BEFORE TRUNCATE ON "AuditEvent"
  FOR EACH STATEMENT EXECUTE FUNCTION audit_append_only();
