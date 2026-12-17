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
  kind?: "OBJECTIVE" | "THEORY";
  question: string;
  topicId: string;
  // Not used for theory questions.
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctAnswer?: number;
  markingGuide?: string;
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

export interface MarkingQuestion {
  questionId: string;
  question: string;
  marks: number;
  markingGuide: string | null;
  textAnswer: string;
  awardedMarks: number | null;
  feedback: string | null;
}

export interface AttemptForMarking {
  attemptId: string;
  quizId: string;
  quizTitle: string;
  student: string;
  studentCode: string | null;
  score: number | null;
  totalMarks: number;
  pendingMarking: boolean;
  questions: MarkingQuestion[];
}

export async function getAttemptForMarking(attemptId: string): Promise<AttemptForMarking> {
  return (await api.get(`/quizzes/attempts/${attemptId}/marking`)).data;
}

export async function saveMarks(
  attemptId: string,
  marks: { questionId: string; awardedMarks: number; feedback?: string }[],
): Promise<{ score: number; totalMarks: number; pendingMarking: boolean }> {
  return (await api.patch(`/quizzes/attempts/${attemptId}/marking`, { marks })).data;
}

export interface DrawnQuestion {
  id: string;
  kind: "OBJECTIVE" | "THEORY";
  topic: string;
  year: number | null;
  number: number | null;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: number;
  explanation: string | null;
}

export interface BankOptions {
  subjectName: string;
  topics: { name: string; objective: number; theory: number }[];
  years: { year: number; objective: number; theory: number }[];
}

export async function getBankOptions(subjectId: string): Promise<BankOptions> {
  return (await api.get("/quiz-past-questions/options", { params: { subjectId } })).data;
}

export async function drawPastQuestions(payload: {
  subjectId: string;
  topic?: string;
  year?: number;
  objectiveCount: number;
  theoryCount: number;
  excludeIds?: string[];
}): Promise<{ objective: DrawnQuestion[]; theory: DrawnQuestion[]; available: { objective: number; theory: number } }> {
  return (await api.post("/quiz-past-questions/draw", payload)).data;
}
