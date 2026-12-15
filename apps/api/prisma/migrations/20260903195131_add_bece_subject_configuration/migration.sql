-- CreateEnum
CREATE TYPE "BeceSubjectCategory" AS ENUM ('CORE', 'ELIGIBLE');

-- CreateTable
CREATE TABLE "BeceSubjectConfig" (
    "id" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "category" "BeceSubjectCategory" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BeceSubjectConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BeceSubjectConfig_classId_idx" ON "BeceSubjectConfig"("classId");

-- CreateIndex
CREATE UNIQUE INDEX "BeceSubjectConfig_classId_subjectId_key" ON "BeceSubjectConfig"("classId", "subjectId");

-- AddForeignKey
ALTER TABLE "BeceSubjectConfig" ADD CONSTRAINT "BeceSubjectConfig_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BeceSubjectConfig" ADD CONSTRAINT "BeceSubjectConfig_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
