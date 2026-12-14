-- CreateEnum
CREATE TYPE "ElectionStage" AS ENUM ('NOTICE', 'CANDIDATES', 'RESULTS');

-- CreateTable
CREATE TABLE "Election" (
    "id" UUID NOT NULL,
    "titleEn" VARCHAR(160) NOT NULL,
    "titleHa" VARCHAR(160) NOT NULL,
    "noticeEn" TEXT NOT NULL,
    "noticeHa" TEXT NOT NULL,
    "nominationsClose" TIMESTAMPTZ(3),
    "heldAt" TIMESTAMPTZ(3) NOT NULL,
    "location" VARCHAR(200),
    "stage" "ElectionStage" NOT NULL DEFAULT 'NOTICE',
    "status" "PublishStatus" NOT NULL DEFAULT 'DRAFT',
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Election_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Candidate" (
    "id" UUID NOT NULL,
    "electionId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "officeEn" VARCHAR(120) NOT NULL,
    "officeHa" VARCHAR(120) NOT NULL,
    "statementEn" VARCHAR(2000),
    "statementHa" VARCHAR(2000),
    "consentDate" DATE NOT NULL,
    "votes" INTEGER,
    "elected" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Candidate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Candidate_electionId_idx" ON "Candidate"("electionId");

-- AddForeignKey
ALTER TABLE "Candidate" ADD CONSTRAINT "Candidate_electionId_fkey" FOREIGN KEY ("electionId") REFERENCES "Election"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ---------- Hand-written rules ----------

ALTER TABLE "Candidate" ADD CONSTRAINT "candidate_votes_not_negative" CHECK ("votes" IS NULL OR "votes" >= 0);
