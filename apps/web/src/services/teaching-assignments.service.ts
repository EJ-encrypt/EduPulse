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
