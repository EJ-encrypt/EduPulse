import api from "@/lib/axios";

export interface CreateStudentPayload {
  firstName: string;
  lastName: string;
  classId: string;
}

export async function createStudent(
  data: CreateStudentPayload,
) {
  const response = await api.post(
    "/students",
    data,
  );

  return response.data;
}

export async function updateStudentStatus(
  studentId: string,
  isActive: boolean,
) {
  const response = await api.patch(
    `/students/${studentId}/status`,
    { isActive },
  );

  return response.data;
}

export async function getStudentDashboard() {
  const response = await api.get(
    "/students/dashboard",
  );

  return response.data;
}

export async function getStudentSubjects() {
  const response = await api.get(
    "/students/subjects",
  );

  return response.data;
}

export async function getSubjectQuizzes(
  subjectId: string,
) {
  const response = await api.get(
    `/students/subjects/${subjectId}/quizzes`,
  );

  return response.data;
}

export async function startQuiz(
  quizId: string,
) {
  const response = await api.post(
    `/quizzes/${quizId}/start`,
  );

  return response.data;
}

export interface SubmitQuizAnswer {
  questionId: string;
  /** Objective questions. */
  selectedAnswer?: 1 | 2 | 3 | 4;
  /** Theory questions: the written answer. */
  textAnswer?: string;
}

export interface SubmitQuizPayload {
  answers: SubmitQuizAnswer[];
  autoSubmit?: boolean;
}

export async function submitQuizAttempt(
  attemptId: string,
  data: SubmitQuizPayload,
) {
  const response = await api.post(
    `/quizzes/attempts/${attemptId}/submit`,
    data,
  );

  return response.data;
}

export async function getStudentResults() {
  const response = await api.get(
    "/quizzes/results",
  );

  return response.data;
}

export async function getQuizReview(
  attemptId: string,
) {
  const response = await api.get(
    `/quizzes/attempts/${attemptId}/review`,
  );

  return response.data;
}

// Performance Intelligence — self-scoped from the JWT, backend-computed.
// The frontend never calculates percentage, classification, evidence
// strength, trend, or focus priority itself; it only renders these
// canonical, server-owned values.

export type PerformanceClassification =
  | "WEAK"
  | "DEVELOPING"
  | "PROFICIENT"
  | "STRONG"
  | "INSUFFICIENT_DATA";

export type EvidenceStrength = "INSUFFICIENT_DATA" | "MODERATE" | "HIGH";

export type PerformanceTrend =
  | "IMPROVING"
  | "STABLE"
  | "DECLINING"
  | "INSUFFICIENT_DATA";

export type TopicPriority = "HIGH" | "MEDIUM" | "LOW" | null;

export interface PerformanceOverview {
  assessedTopicCount: number;
  strongCount: number;
  proficientCount: number;
  developingCount: number;
  weakCount: number;
  insufficientDataCount: number;
}

export interface PerformanceTopicEntry {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number | null;
  classification: PerformanceClassification;
  evidenceStrength: EvidenceStrength;
  trend: PerformanceTrend;
  priority: TopicPriority;
}

export interface PerformanceSubjectEntry {
  subjectId: string;
  subjectName: string;
  performance: number | null;
  classification: PerformanceClassification;
  evidenceStrength: EvidenceStrength;
  trend: PerformanceTrend;
  topics: PerformanceTopicEntry[];
}

export interface PerformanceStrongArea {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number;
  evidenceStrength: "MODERATE" | "HIGH";
  trend: PerformanceTrend;
}

export interface PerformanceFocusArea {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number;
  classification: "WEAK" | "DEVELOPING";
  evidenceStrength: "MODERATE" | "HIGH";
  priority: "HIGH" | "MEDIUM";
  trend: PerformanceTrend;
}

export interface StudentPerformanceIntelligence {
  overview: PerformanceOverview;
  subjects: PerformanceSubjectEntry[];
  strongAreas: PerformanceStrongArea[];
  focusAreas: PerformanceFocusArea[];
}

export async function getStudentPerformanceIntelligence(): Promise<StudentPerformanceIntelligence> {
  const response = await api.get(
    "/students/performance-intelligence",
  );

  return response.data;
}
export interface NewStudentCredentials {
  id: string;
  studentId: string;
  firstName: string;
  lastName: string;
  password: string;
}

/** Adds several students to one class; returns each one's login once. */
export async function createStudentsInClass(
  classId: string,
  students: Array<{ firstName: string; lastName: string }>,
): Promise<{ students: NewStudentCredentials[] }> {
  const response = await api.post("/students/bulk", { classId, students });
  return response.data;
}

/** Admin only: gives a student a new random 5-digit password. */
export async function resetStudentPassword(id: string): Promise<NewStudentCredentials> {
  const response = await api.patch(`/students/${id}/reset-password`);
  return response.data;
}
