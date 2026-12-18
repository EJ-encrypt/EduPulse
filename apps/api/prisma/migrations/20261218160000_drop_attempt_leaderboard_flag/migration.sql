-- Leaderboard eligibility is decided by Quiz.countsForLeaderboard; the
-- per-attempt copy was never read.
ALTER TABLE "QuizAttempt" DROP COLUMN "isLeaderboardEligible";
