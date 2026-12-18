import api from "@/lib/axios";

export interface TeacherMockSubjectRef {
  subjectId: string;
  subjectName: string;
  /** Students with a score entered in this subject. */
  submittedCount: number;
  totalStudents: number;
}

export interface TeacherClassMock {
  mockId: string;
  mockNumber: number;
  name: string;
  date: string | null;
  isActive: boolean;
  finalized: boolean;
  mySubjects: TeacherMockSubjectRef[];
}

export interface TeacherClassMocksResponse {
  classId: string;
  className: string;
  mocks: TeacherClassMock[];
}

export async function getTeacherClassMocks(
  classId: string,
): Promise<TeacherClassMocksResponse> {
  const response = await api.get(
    `/bece-pulse/teacher/classes/${classId}/mocks`,
  );

  return response.data;
}

// Roster — Decimal fields (rawScore/maxScore) arrive as numeric strings
// over JSON, never assume they are already JS numbers.
export interface MockRosterResult {
  rawScore: string;
  maxScore: string;
  grade: number | null;
  teacherId: string;
  submittedAt: string;
}

export interface MockRosterStudent {
  studentId: string;
  studentCode: string | null;
  name: string;
  existingResult: MockRosterResult | null;
}

export interface MockRoster {
  mockId: string;
  classId: string;
  subjectId: string;
  finalized: boolean;
  students: MockRosterStudent[];
}

export async function getMockRoster(
  mockId: string,
  classId: string,
  subjectId: string,
): Promise<MockRoster> {
  const response = await api.get(
    `/bece-pulse/mocks/${mockId}/classes/${classId}/subjects/${subjectId}/roster`,
  );

  return response.data;
}

export interface SubmitMockResultEntry {
  studentId: string;
  rawScore: number;
  maxScore: number;
}

export async function submitMockResults(
  mockId: string,
  classId: string,
  subjectId: string,
  results: SubmitMockResultEntry[],
): Promise<MockRoster> {
  const response = await api.put(
    `/bece-pulse/mocks/${mockId}/classes/${classId}/subjects/${subjectId}/results`,
    { results },
  );

  return response.data;
}

// Class-level, post-completion results — one call, never one aggregate
// request per student. No rawScore/maxScore/teacherId is ever returned
// here; grades/aggregate are always server-computed.
export interface MockClassResultSubjectGrade {
  subjectId: string;
  subjectName: string;
  grade: number;
  /** Admin view only: the stored result and its raw score, for corrections. */
  resultId?: string;
  rawScore?: number;
  maxScore?: number;
}

export interface MockClassResultEligibleGrade extends MockClassResultSubjectGrade {
  selected: boolean;
}

export interface MockClassResultStudent {
  studentId: string;
  studentCode: string | null;
  name: string;
  aggregate: number;
  core: MockClassResultSubjectGrade[];
  eligible: MockClassResultEligibleGrade[];
}

export interface MockClassResults {
  mockId: string;
  mockNumber: number;
  mockName: string;
  mockDate: string | null;
  isActive: boolean;
  classId: string;
  className: string;
  finalized: true;
  students: MockClassResultStudent[];
}

export async function getTeacherMockClassResults(
  mockId: string,
  classId: string,
): Promise<MockClassResults> {
  const response = await api.get(
    `/bece-pulse/teacher/classes/${classId}/mocks/${mockId}/results`,
  );

  return response.data;
}
