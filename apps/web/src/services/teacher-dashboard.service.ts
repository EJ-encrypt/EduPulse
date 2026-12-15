import api from "@/lib/axios";

import type {
  PerformanceClassification,
  EvidenceStrength,
  PerformanceTrend,
  PerformanceOverview,
  PerformanceSubjectEntry,
  PerformanceStrongArea,
  PerformanceFocusArea,
} from "./students.service";

export async function getTeacherDashboard() {
  const response = await api.get(
    "/teachers/dashboard",
  );

  return response.data;
}

export async function getMyClasses() {
  const response = await api.get(
    "/teachers/my-classes",
  );

  return response.data;
}

export async function getClassSubjectPerformance(
  classId: string,
  subjectId: string,
) {
  const response = await api.get(
    `/teachers/classes/${classId}/subjects/${subjectId}`,
  );

  return response.data;
}

// Teacher Performance Intelligence — restricted to subjects the teacher
// actually holds a TeachingAssignment for in the selected class. The
// backend is the source of truth for percentage/classification/evidence
// strength/trend/priority; the frontend only renders these values.

export interface ClassPerformanceTopic {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number | null;
  classification: PerformanceClassification;
  evidenceStrength: EvidenceStrength;
  trend: PerformanceTrend;
  studentsWithEvidence: number;
}

export interface ClassPerformanceSubject {
  subjectId: string;
  subjectName: string;
  performance: number | null;
  classification: PerformanceClassification;
  evidenceStrength: EvidenceStrength;
  trend: PerformanceTrend;
  studentsWithEvidence: number;
  topics: ClassPerformanceTopic[];
}

export interface ClassStrongArea {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number;
  evidenceStrength: "MODERATE" | "HIGH";
  studentsWithEvidence: number;
}

export interface ClassFocusArea {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number;
  classification: "WEAK" | "DEVELOPING";
  evidenceStrength: "MODERATE" | "HIGH";
  priority: "HIGH" | "MEDIUM";
  studentsWithEvidence: number;
}

export interface StudentAttentionEntry {
  studentId: string;
  studentName: string;
  studentCode: string | null;
  weakTopicCount: number;
  developingTopicCount: number;
  highEvidenceWeakTopicCount: number;
  attentionTier: "HIGH" | "MEDIUM";
}

export interface ClassPerformanceIntelligence {
  class: { classId: string; className: string };
  overview: PerformanceOverview & { totalStudents: number };
  subjects: ClassPerformanceSubject[];
  strongAreas: ClassStrongArea[];
  focusAreas: ClassFocusArea[];
  studentsNeedingAttention: StudentAttentionEntry[];
}

export async function getClassPerformanceIntelligence(
  classId: string,
): Promise<ClassPerformanceIntelligence> {
  const response = await api.get(
    `/teachers/performance-intelligence/classes/${classId}`,
  );

  return response.data;
}

export interface TeacherStudentPerformanceIntelligence {
  student: { studentId: string; name: string; studentCode: string | null };
  classId: string;
  className: string;
  overview: PerformanceOverview;
  subjects: PerformanceSubjectEntry[];
  strongAreas: PerformanceStrongArea[];
  focusAreas: PerformanceFocusArea[];
}

export async function getStudentPerformanceIntelligence(
  classId: string,
  studentId: string,
): Promise<TeacherStudentPerformanceIntelligence> {
  const response = await api.get(
    `/teachers/performance-intelligence/classes/${classId}/students/${studentId}`,
  );

  return response.data;
}
