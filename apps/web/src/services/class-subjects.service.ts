import api from "@/lib/axios";

export async function getClassSubjects(
  classId: string,
) {
  const response = await api.get(
    `/class-subjects/${classId}`,
  );

  return response.data;
}

export interface AssignSubjectToClassPayload {
  classId: string;
  subjectId: string;
}

export async function assignSubjectToClass(
  data: AssignSubjectToClassPayload,
) {
  const response = await api.post(
    "/class-subjects",
    data,
  );

  return response.data;
}

/** Stops a class offering a subject (refused once it has quizzes or mock results). */
export async function removeSubjectFromClass(classId: string, subjectId: string) {
  const response = await api.delete(`/class-subjects/${classId}/${subjectId}`);
  return response.data;
}
