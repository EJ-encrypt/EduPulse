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
