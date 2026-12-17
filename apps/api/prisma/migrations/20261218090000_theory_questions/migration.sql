-- CreateEnum
CREATE TYPE "QuestionKind" AS ENUM ('OBJECTIVE', 'THEORY');

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "kind" "QuestionKind" NOT NULL DEFAULT 'OBJECTIVE',
ADD COLUMN     "markingGuide" TEXT;

-- AlterTable
ALTER TABLE "QuizAttempt" ADD COLUMN     "pendingMarking" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "StudentAnswer" ADD COLUMN     "awardedMarks" INTEGER,
ADD COLUMN     "feedback" TEXT,
ADD COLUMN     "textAnswer" TEXT;

-- AlterTable
ALTER TABLE "PastQuestion" ADD COLUMN     "kind" "QuestionKind" NOT NULL DEFAULT 'OBJECTIVE';

