import api from "@/lib/axios";

export interface CreateTeachingAssignmentPayload {
  teacherId: string;
  classId: string;
  subjectId: string;
}

export async function createTeachingAssignment(
  data: CreateTeachingAssignmentPayload,
) {
  const response = await api.post(
    "/teaching-assignments",
    data,
  );

  return response.data;
}

/** Replaces everything a teacher is assigned to with these class-subject pairs. */
export async function setTeacherAssignments(
  teacherId: string,
  assignments: Array<{ classId: string; subjectId: string }>,
): Promise<{ added: number; removed: number }> {
  const response = await api.put(`/teaching-assignments/teachers/${teacherId}`, { assignments });
  return response.data;
}
