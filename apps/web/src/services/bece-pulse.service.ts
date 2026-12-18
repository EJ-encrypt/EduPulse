import api from "@/lib/axios";
import type { MockClassResults } from "./bece-pulse-teacher.service";

export type BeceSubjectCategory = "CORE" | "ELIGIBLE";

export interface BeceSubjectConfigEntry {
  subjectId: string;
  subjectName: string;
  category: BeceSubjectCategory | null;
}

export async function getBeceSubjectConfig(
  classId: string,
) {
  const response = await api.get(
    `/bece-pulse/classes/${classId}/config`,
  );

  return response.data;
}

export interface SetBeceSubjectConfigEntry {
  subjectId: string;
  category: BeceSubjectCategory;
}

export async function setBeceSubjectConfig(
  classId: string,
  subjects: SetBeceSubjectConfigEntry[],
) {
  const response = await api.put(
    `/bece-pulse/classes/${classId}/config`,
    { subjects },
  );

  return response.data;
}

// Mock management ------------------------------------------------------

export interface Mock {
  id: string;
  schoolId: string;
  mockNumber: number;
  name: string;
  date: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MockListItem {
  id: string;
  mockNumber: number;
  name: string;
  date: string | null;
  isActive: boolean;
  participatingClassCount: number;
}

export interface MockRequiredSubject {
  subjectId: string;
  subjectName: string;
  category: BeceSubjectCategory;
}

/** A required subject with how far score entry has got. */
export interface MockDetailSubject extends MockRequiredSubject {
  submittedCount: number;
  totalStudents: number;
  teachers: string[];
}

export interface MockDetailClass {
  classId: string;
  className: string;
  finalized: boolean;
  totalStudents: number;
  requiredSubjects: MockDetailSubject[];
}

export interface MockDetail {
  id: string;
  mockNumber: number;
  name: string;
  date: string | null;
  isActive: boolean;
  classes: MockDetailClass[];
}

export async function getMocks(): Promise<MockListItem[]> {
  const response = await api.get("/bece-pulse/mocks");

  return response.data;
}

export interface CreateMockPayload {
  mockNumber: number;
  name: string;
  date?: string;
}

export async function createMock(
  data: CreateMockPayload,
): Promise<Mock> {
  const response = await api.post(
    "/bece-pulse/mocks",
    data,
  );

  return response.data;
}

export async function getMockDetail(
  mockId: string,
): Promise<MockDetail> {
  const response = await api.get(
    `/bece-pulse/mocks/${mockId}`,
  );

  return response.data;
}

export async function setMockClasses(
  mockId: string,
  classIds: string[],
): Promise<MockDetail> {
  const response = await api.put(
    `/bece-pulse/mocks/${mockId}/classes`,
    { classIds },
  );

  return response.data;
}

export async function updateMockStatus(
  mockId: string,
  isActive: boolean,
): Promise<Mock> {
  const response = await api.patch(
    `/bece-pulse/mocks/${mockId}/status`,
    { isActive },
  );

  return response.data;
}

/** Admin: one class's finalised results for a Mock. */
export async function getMockClassResults(
  mockId: string,
  classId: string,
): Promise<MockClassResults> {
  const response = await api.get(
    `/bece-pulse/mocks/${mockId}/classes/${classId}/results`,
  );

  return response.data;
}

/** Admin: correct one student's score in one subject. The grade is recalculated. */
export async function correctMockResult(
  resultId: string,
  data: { rawScore: number; maxScore: number },
) {
  const response = await api.patch(`/bece-pulse/mock-results/${resultId}`, data);

  return response.data;
}
