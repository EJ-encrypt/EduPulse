import api from "@/lib/axios";

export interface LeaderboardEntry {
  /** null when the student has not taken a leaderboard quiz yet. */
  position: number | null;
  name: string;
  studentCode: string | null;
  averagePercent: number | null;
  quizzesTaken: number;
  isYou: boolean;
}

export interface QuizLeaderboard {
  classId: string;
  className: string;
  /** Published quizzes in this class that count for the leaderboard. */
  quizzesCounted: number;
  entries: LeaderboardEntry[];
}

/** Student: their own class. */
export async function getMyLeaderboard(): Promise<QuizLeaderboard> {
  return (await api.get("/leaderboard/me")).data;
}

/** Teacher (classes they teach) or admin (any class in the school). */
export async function getClassLeaderboard(classId: string): Promise<QuizLeaderboard> {
  return (await api.get(`/leaderboard/class/${classId}`)).data;
}
