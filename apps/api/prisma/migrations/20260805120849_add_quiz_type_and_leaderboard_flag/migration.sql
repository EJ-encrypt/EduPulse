-- AlterTable
ALTER TABLE "Quiz" ALTER COLUMN "type" SET DEFAULT 'PRACTICE';

-- AlterTable
ALTER TABLE "QuizAttempt" ADD COLUMN     "isLeaderboardEligible" BOOLEAN NOT NULL DEFAULT false;
