import api from "@/lib/axios";

export interface PastQuestionSummary {
  subject: string;
  total: number;
  ours: number;
  theory: number;
  topics: { topic: string; shared: number; ours: number; theory: number }[];
  years: number[];
}

export interface PastQuestionUpload {
  id?: string;
  kind?: "OBJECTIVE" | "THEORY";
  subject: string;
  topic: string;
  year?: number | null;
  number?: number | null;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: number;
  explanation?: string | null;
  isSample?: boolean;
}

export async function getPastQuestionSummary(): Promise<PastQuestionSummary[]> {
  return (await api.get("/practice/admin/questions/summary")).data;
}

export async function importPastQuestions(questions: PastQuestionUpload[]): Promise<{ created: number; updated: number }> {
  return (await api.post("/practice/admin/questions/import", { questions })).data;
}

export async function deletePastQuestions(subject: string, topic?: string): Promise<{ deleted: number }> {
  return (await api.delete("/practice/admin/questions", { params: { subject, topic } })).data;
}
