-- CreateEnum
CREATE TYPE "RetentionKind" AS ENUM ('MEMBER', 'UNVERIFIED', 'MESSAGE');

-- DropForeignKey
ALTER TABLE "DuesPayment" DROP CONSTRAINT "DuesPayment_membershipId_fkey";

-- AlterTable
ALTER TABLE "DuesPayment" ALTER COLUMN "membershipId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "RetentionRule" (
    "kind" "RetentionKind" NOT NULL,
    "months" INTEGER NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "setById" UUID NOT NULL,
    "lastRunAt" TIMESTAMPTZ(3),

    CONSTRAINT "RetentionRule_pkey" PRIMARY KEY ("kind")
);

-- AddForeignKey
ALTER TABLE "DuesPayment" ADD CONSTRAINT "DuesPayment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RetentionRule" ADD CONSTRAINT "RetentionRule_setById_fkey" FOREIGN KEY ("setById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- The last guard against a slip that would delete everyone.
ALTER TABLE "RetentionRule" ADD CONSTRAINT "retention_months" CHECK ("months" >= CASE WHEN "kind" = 'MEMBER' THEN 12 ELSE 3 END);
