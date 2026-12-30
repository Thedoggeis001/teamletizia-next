-- AlterTable
ALTER TABLE "ContactMessage" ADD COLUMN     "lang" TEXT,
ADD COLUMN     "readAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "ContactMessage_readAt_idx" ON "ContactMessage"("readAt");
