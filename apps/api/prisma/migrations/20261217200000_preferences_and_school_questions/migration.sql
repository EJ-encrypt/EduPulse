-- AlterTable
ALTER TABLE "User" ADD COLUMN     "preferences" JSONB;

-- AlterTable
ALTER TABLE "PastQuestion" ADD COLUMN     "schoolId" TEXT;

-- CreateIndex
CREATE INDEX "PastQuestion_schoolId_idx" ON "PastQuestion"("schoolId");

