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

// Admin Performance Intelligence — school-scoped from the authenticated
// Admin's JWT. The backend derives the school server-side; no schoolId is
// ever sent from the frontend. Canonical classification/evidence-strength/
// trend vocabulary is identical to the Student and Teacher views — the
// backend is the single source of truth, the frontend only renders it.

export interface AdminClassComparisonEntry {
  classId: string;
  className: string;
  totalStudents: number;
  assessedTopicCount: number;
  strongCount: number;
  proficientCount: number;
  developingCount: number;
  weakCount: number;
  insufficientDataCount: number;
}

export interface AdminPerformanceTopic {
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

export interface AdminPerformanceSubject {
  subjectId: string;
  subjectName: string;
  performance: number | null;
  classification: PerformanceClassification;
  evidenceStrength: EvidenceStrength;
  trend: PerformanceTrend;
  studentsWithEvidence: number;
  topics: AdminPerformanceTopic[];
}

export interface AdminStrongArea {
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  performance: number;
  evidenceStrength: "MODERATE" | "HIGH";
  studentsWithEvidence: number;
}

export interface AdminFocusArea {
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

export interface AdminStudentAttentionEntry {
  studentId: string;
  studentName: string;
  studentCode: string | null;
  classId: string | null;
  className: string | null;
  weakTopicCount: number;
  developingTopicCount: number;
  highEvidenceWeakTopicCount: number;
  attentionTier: "HIGH" | "MEDIUM";
}

export interface AdminSchoolPerformanceIntelligence {
  school: { schoolId: string; schoolName: string };
  overview: PerformanceOverview & { totalStudents: number; totalClasses: number };
  classes: AdminClassComparisonEntry[];
  subjects: AdminPerformanceSubject[];
  strongAreas: AdminStrongArea[];
  focusAreas: AdminFocusArea[];
  studentsNeedingAttention: AdminStudentAttentionEntry[];
}

export async function getSchoolPerformanceIntelligence(): Promise<AdminSchoolPerformanceIntelligence> {
  const response = await api.get("/admin/performance-intelligence");
  return response.data;
}

export interface AdminClassPerformanceIntelligence {
  class: { classId: string; className: string };
  overview: PerformanceOverview & { totalStudents: number };
  subjects: AdminPerformanceSubject[];
  strongAreas: AdminStrongArea[];
  focusAreas: AdminFocusArea[];
  studentsNeedingAttention: Array<{
    studentId: string;
    studentName: string;
    studentCode: string | null;
    weakTopicCount: number;
    developingTopicCount: number;
    highEvidenceWeakTopicCount: number;
    attentionTier: "HIGH" | "MEDIUM";
  }>;
}

export async function getClassPerformanceIntelligence(
  classId: string,
): Promise<AdminClassPerformanceIntelligence> {
  const response = await api.get(`/admin/performance-intelligence/classes/${classId}`);
  return response.data;
}

export interface AdminStudentPerformanceIntelligence {
  student: { studentId: string; name: string; studentCode: string | null };
  classId: string;
  className: string;
  overview: PerformanceOverview;
  subjects: PerformanceSubjectEntry[];
  strongAreas: PerformanceStrongArea[];
  focusAreas: PerformanceFocusArea[];
}

export async function getStudentPerformanceIntelligence(
  studentId: string,
): Promise<AdminStudentPerformanceIntelligence> {
  const response = await api.get(`/admin/performance-intelligence/students/${studentId}`);
  return response.data;
}
