import api from "@/lib/axios";

export interface PracticeTopic {
  name: string;
  questionCount: number;
}

export interface PracticeSubject {
  subjectId: string;
  name: string;
  questionCount: number;
  topics: PracticeTopic[];
}

export interface PracticeQuestion {
  id: string;
  topic: string;
  year: number | null;
  number: number | null;
  isSample: boolean;
  question: string;
  options: string[];
}

export interface PracticeSession {
  attemptId: string;
  subject: { id: string; name: string };
  topic: string | null;
  questions: PracticeQuestion[];
}

/** A saved answer. Marks are only revealed once the session is submitted. */
export interface PracticeFeedback {
  questionId: string;
  selected: number;
}

export interface PracticeReviewQuestion extends PracticeQuestion {
  selected: number | null;
  correct: boolean | null;
  correctAnswer: number | null;
  explanation: string | null;
}

export interface PracticeReview {
  attemptId: string;
  subject: { id: string; name: string } | null;
  topic: string | null;
  score: number;
  totalQuestions: number;
  startedAt: string;
  submittedAt: string | null;
  questions: PracticeReviewQuestion[];
}

export interface PracticeHistoryItem {
  id: string;
  subject: { id: string; name: string };
  topic: string | null;
  source: "BECE_PAST" | "AI";
  score: number;
  totalQuestions: number;
  answered: number;
  percentage: number;
  startedAt: string;
  submittedAt: string;
}

export async function getPracticeCatalog(): Promise<PracticeSubject[]> {
  const response = await api.get("/practice/catalog");
  return response.data;
}

export async function startPractice(payload: {
  subjectId: string;
  topic?: string;
  count?: number;
}): Promise<PracticeSession> {
  const response = await api.post("/practice/sessions", payload);
  return response.data;
}

export async function answerPractice(
  attemptId: string,
  questionId: string,
  selectedAnswer: number,
): Promise<PracticeFeedback> {
  const response = await api.post(`/practice/sessions/${attemptId}/answers`, {
    questionId,
    selectedAnswer,
  });
  return response.data;
}

export async function finishPractice(attemptId: string): Promise<PracticeReview> {
  const response = await api.post(`/practice/sessions/${attemptId}/finish`);
  return response.data;
}

export async function getPracticeReview(attemptId: string): Promise<PracticeReview> {
  const response = await api.get(`/practice/sessions/${attemptId}`);
  return response.data;
}

export async function getPracticeHistory(
  subjectId?: string,
  topic?: string,
): Promise<PracticeHistoryItem[]> {
  const response = await api.get("/practice/history", {
    params: { subjectId: subjectId || undefined, topic: topic || undefined },
  });
  return response.data;
}
