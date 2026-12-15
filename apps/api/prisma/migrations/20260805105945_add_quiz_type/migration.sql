-- CreateEnum
CREATE TYPE "QuizType" AS ENUM ('PRACTICE', 'TEST');

-- DropForeignKey
ALTER TABLE "Quiz" DROP CONSTRAINT "Quiz_teacherId_fkey";

-- AlterTable
ALTER TABLE "Quiz" ADD COLUMN     "type" "QuizType" NOT NULL DEFAULT 'TEST',
ALTER COLUMN "teacherId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Quiz" ADD CONSTRAINT "Quiz_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
