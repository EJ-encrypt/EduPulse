import api from "@/lib/axios";

// Self-scoped Student BECE Pulse endpoints. The backend derives "me" from
// the JWT — no studentId is ever sent from the frontend. No rawScore,
// maxScore, or teacherId is ever returned; grades/aggregate are always
// server-computed.

export interface StudentMockListItem {
  mockId: string;
  mockNumber: number;
  name: string;
  date: string | null;
  isActive: boolean;
  classId: string;
  className: string;
  finalized: boolean;
  aggregate: number | null;
}

export interface StudentMockListResponse {
  mocks: StudentMockListItem[];
}

export async function getStudentMocks(): Promise<StudentMockListResponse> {
  const response = await api.get("/bece-pulse/student/mocks");
  return response.data;
}

export interface StudentMockDetailSubjectGrade {
  subjectId: string;
  subjectName: string;
  grade: number;
}

export interface StudentMockDetailEligibleGrade extends StudentMockDetailSubjectGrade {
  selected: boolean;
}

export interface StudentMockDetail {
  mockId: string;
  mockNumber: number;
  mockName: string;
  mockDate: string | null;
  isActive: boolean;
  classId: string;
  className: string;
  finalized: true;
  aggregate: number;
  core: StudentMockDetailSubjectGrade[];
  eligible: StudentMockDetailEligibleGrade[];
}

export async function getStudentMockDetail(
  mockId: string,
): Promise<StudentMockDetail> {
  const response = await api.get(`/bece-pulse/student/mocks/${mockId}`);
  return response.data;
}

// Projected Aggregate / Performance Intelligence — an EduPulse projection,
// NOT an official WAEC/BECE/CSSPS result. Dynamically calculated on every
// request; nothing is persisted or cached.

export type ProjectionTrend = "IMPROVING" | "STABLE" | "DECLINING" | "INSUFFICIENT_DATA";
export type ProjectionConfidence = "LOW" | "MODERATE" | "HIGH";
export type ProjectionEvidenceStrength = "INSUFFICIENT_DATA" | "MODERATE" | "HIGH";

export interface ProjectedAggregateBasedOnMock {
  mockId: string;
  mockNumber: number;
  name: string;
  date: string | null;
}

export interface ProjectedSubject {
  subjectId: string;
  subjectName: string;
  category: "CORE" | "ELIGIBLE";
  projectedGrade: number;
  gradeRange: { lowerBound: number; upperBound: number };
  latestMockGrade: number;
  trend: ProjectionTrend;
  evidenceStrength: ProjectionEvidenceStrength;
  selectedForAggregate: boolean;
}

export interface StudentProjectedAggregate {
  status: "NOT_AVAILABLE" | "AVAILABLE";
  reason: string | null;
  studentId: string;
  classId: string;
  basedOnMock: ProjectedAggregateBasedOnMock | null;
  projectedAggregate: { lowerBound: number; upperBound: number; mostLikely: number } | null;
  mocksUsed: number;
  confidence: ProjectionConfidence | null;
  explanation: string | null;
  subjects: ProjectedSubject[];
}

export async function getStudentProjectedAggregate(): Promise<StudentProjectedAggregate> {
  const response = await api.get("/bece-pulse/student/projected-aggregate");
  return response.data;
}
