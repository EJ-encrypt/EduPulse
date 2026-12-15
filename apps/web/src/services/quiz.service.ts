import api from "@/lib/axios";

export interface CreateQuizPayload {
  title: string;
  description?: string;
  type: "PRACTICE" | "TEST";
  durationMinutes?: number;
  countsForLeaderboard: boolean;
  classId: string;
  subjectId: string;
}

export async function createQuiz(
  data: CreateQuizPayload,
) {
  const response = await api.post(
    "/quizzes",
    data,
  );

  return response.data;
}

export interface CreateQuestionPayload {
  question: string;
  topicId: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: number;
  marks: number;
}

export async function createQuestion(
  quizId: string,
  data: CreateQuestionPayload,
) {
  const response = await api.post(
    `/quizzes/${quizId}/questions`,
    data,
  );

  return response.data;
}

export async function publishQuiz(
  quizId: string,
) {
  const response = await api.patch(
    `/quizzes/${quizId}/publish`,
  );

  return response.data;
}

export async function getMyQuizzes() {
  const response = await api.get(
    "/quizzes/my-quizzes",
  );

  return response.data;
}

export async function getQuizAnalytics(
  quizId: string,
) {
  const response = await api.get(
    `/teachers/quizzes/${quizId}/analytics`,
  );

  return response.data;
}

export async function getQuizResults(
  quizId: string,
) {
  const response = await api.get(
    `/quizzes/${quizId}/results`,
  );

  return response.data;
}
