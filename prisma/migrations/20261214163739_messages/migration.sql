-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('SMS', 'WHATSAPP', 'EMAIL');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('QUEUED', 'SENDING', 'SENT', 'FAILED', 'UNKNOWN');

-- AlterTable
ALTER TABLE "Membership" ADD COLUMN     "lang" VARCHAR(2) NOT NULL DEFAULT 'en',
ADD COLUMN     "messagesOff" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Broadcast" (
    "id" UUID NOT NULL,
    "channel" "Channel" NOT NULL,
    "audience" VARCHAR(400) NOT NULL,
    "subject" VARCHAR(120),
    "body" VARCHAR(5000) NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Broadcast_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" UUID NOT NULL,
    "broadcastId" UUID,
    "membershipId" UUID NOT NULL,
    "channel" "Channel" NOT NULL,
    "address" VARCHAR(254) NOT NULL,
    "subject" VARCHAR(120),
    "body" VARCHAR(1000),
    "status" "DeliveryStatus" NOT NULL DEFAULT 'QUEUED',
    "error" VARCHAR(300),
    "queuedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Delivery_status_queuedAt_idx" ON "Delivery"("status", "queuedAt");

-- CreateIndex
CREATE INDEX "Delivery_membershipId_idx" ON "Delivery"("membershipId");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_broadcastId_address_key" ON "Delivery"("broadcastId", "address");

-- AddForeignKey
ALTER TABLE "Broadcast" ADD CONSTRAINT "Broadcast_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "AdminUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_broadcastId_fkey" FOREIGN KEY ("broadcastId") REFERENCES "Broadcast"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- An automatic notice carries its own text. A message to a group keeps its text once, on the broadcast.
ALTER TABLE "Delivery" ADD CONSTRAINT "delivery_has_text" CHECK (("broadcastId" IS NULL) = ("body" IS NOT NULL));
