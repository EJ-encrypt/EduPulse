import api from "@/lib/axios";

export type TopicStatus = "weak" | "developing" | "proficient" | "strong" | "not_enough_data";

export interface MockStanding {
  mockId: string;
  mockNumber: number;
  name: string;
  date: string | null;
  classSize: number;
  classAverage: number;
  classBest: number;
  aggregate: number | null;
  position: number | null;
  ranking: { position: number; name: string; aggregate: number; isYou: boolean }[];
}

export interface StudentStanding {
  student: { name: string; studentId: string | null; className: string | null; schoolName: string | null };
  latest: MockStanding | null;
  positionChange: number | null;
  aggregateChange: number | null;
  mocks: MockStanding[];
}

export interface WeakAreaTopic {
  subjectId: string;
  subject: string;
  topic: string;
  answered: number;
  accuracy: number;
  quizAccuracy: number | null;
  practiceAccuracy: number | null;
  quiz: { answered: number; correct: number };
  practice: { answered: number; correct: number };
  status: TopicStatus;
}

export interface WeakAreas {
  minAnswers: number;
  summary: { weak: number; developing: number; proficient: number; strong: number };
  topics: WeakAreaTopic[];
}

export interface StudentSummaryRow {
  studentId: string;
  studentCode: string | null;
  name: string;
  quizzesTaken: number;
  average: number | null;
}

export interface TeacherClassSubject {
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  studentCount: number;
  quizzesPublished: number;
  submissions: number;
  averageScore: number | null;
  participationRate: number;
  topStudents: StudentSummaryRow[];
  needsSupport: StudentSummaryRow[];
  topics: { topic: string; answered: number; accuracy: number; status: TopicStatus }[];
  recentQuizzes: { quizId: string; title: string; createdAt: string; submissions: number; average: number | null }[];
  practice: { sessions: number; sessionsThisWeek: number; activeStudents: number; average: number | null };
  latestMock: {
    name: string;
    mockNumber: number;
    classAverageAggregate: number;
    bestAggregate: number;
    subjectAverageGrade: number | null;
  } | null;
}

export interface TeacherPractice {
  className: string;
  subjectName: string;
  students: {
    studentId: string;
    studentCode: string | null;
    name: string;
    sessions: number;
    questionsAnswered: number;
    average: number | null;
    lastPractised: string | null;
  }[];
  topics: { topic: string; answered: number; students: number; accuracy: number; status: TopicStatus }[];
}

export interface ClassReport {
  classId: string;
  className: string;
  students: number;
  activeStudents: number;
  quizzesPublished: number;
  quizSubmissions: number;
  averageQuizScore: number | null;
  quizParticipation: number;
  practiceSessions30d: number;
  practiceStudents30d: number;
  averagePracticeScore: number | null;
  strongestSubject: { subject: string; average: number; attempts: number } | null;
  weakestSubject: { subject: string; average: number; attempts: number } | null;
  subjects: { subject: string; average: number; attempts: number }[];
  latestMock: {
    mockId: string;
    name: string;
    mockNumber: number;
    averageAggregate: number;
    bestAggregate: number;
    worstAggregate: number;
    studentsGraded: number;
    averageChange: number | null;
    bands: { key: string; label: string; count: number }[];
  } | null;
  mockHistory: { name: string; mockNumber: number; averageAggregate: number }[];
}

export interface AdminReports {
  generatedAt: string;
  bands: { key: string; label: string }[];
  totals: {
    classes: number;
    students: number;
    quizzesPublished: number;
    quizSubmissions: number;
    practiceSessions30d: number;
    averageQuizScore: number | null;
  };
  classes: ClassReport[];
}

export async function getStudentStanding(): Promise<StudentStanding> {
  return (await api.get("/insights/student/standing")).data;
}

export async function getWeakAreas(): Promise<WeakAreas> {
  return (await api.get("/insights/student/weak-areas")).data;
}

export async function getTeacherClassSubject(classId: string, subjectId: string): Promise<TeacherClassSubject> {
  return (await api.get("/insights/teacher/class-subject", { params: { classId, subjectId } })).data;
}

export async function getTeacherPractice(classId: string, subjectId: string): Promise<TeacherPractice> {
  return (await api.get("/insights/teacher/practice", { params: { classId, subjectId } })).data;
}

export async function getAdminReports(): Promise<AdminReports> {
  return (await api.get("/insights/admin/reports")).data;
}

export interface AdminHighlights {
  topStudents: Array<{ name: string; className: string; aggregate: number; mockName: string; joint: boolean }>;
  needsAttention:
    | {
        basis: "dropped";
        students: Array<{ name: string; className: string; aggregate: number; previousAggregate: number; change: number }>;
      }
    | { basis: "weakest"; students: Array<{ name: string; className: string; aggregate: number }> };
}

export async function getAdminHighlights(): Promise<AdminHighlights> {
  const response = await api.get("/insights/admin/highlights");
  return response.data;
}

export interface AdminQuizSubject {
  subjectId: string;
  subjectName: string;
  quizzesPublished: number;
  submissions: number;
  averageScore: number | null;
}

export interface AdminQuizSubjects {
  totalPublished: number;
  subjects: AdminQuizSubject[];
}

export async function getAdminQuizSubjects(): Promise<AdminQuizSubjects> {
  return (await api.get("/insights/admin/quizzes")).data;
}

export interface AdminQuizStudentScore {
  studentId: string | null;
  name: string;
  isActive: boolean;
  /** null when the student did not take the quiz. */
  score: number | null;
  totalMarks: number;
  percent: number | null;
  pendingMarking: boolean;
}

export interface AdminQuizRow {
  quizId: string;
  number: number;
  title: string;
  type: string;
  className: string;
  teacherName: string;
  totalMarks: number;
  createdAt: string;
  participated: number;
  notParticipated: number;
  averageScore: number | null;
  students: AdminQuizStudentScore[];
}

export interface AdminQuizSubjectDetail {
  subjectId: string;
  subjectName: string;
  quizzes: AdminQuizRow[];
}

export async function getAdminQuizSubjectDetail(subjectId: string): Promise<AdminQuizSubjectDetail> {
  return (await api.get(`/insights/admin/quizzes/${subjectId}`)).data;
}
