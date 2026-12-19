-- AlterTable
ALTER TABLE "StaffMessage" ADD COLUMN "replyToId" TEXT;

-- CreateIndex
CREATE INDEX "StaffMessage_replyToId_idx" ON "StaffMessage"("replyToId");

-- AddForeignKey
ALTER TABLE "StaffMessage" ADD CONSTRAINT "StaffMessage_replyToId_fkey" FOREIGN KEY ("replyToId") REFERENCES "StaffMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE;
