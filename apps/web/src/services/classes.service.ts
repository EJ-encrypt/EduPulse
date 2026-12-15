import api from "@/lib/axios";

export async function getSchoolClasses() {
  const response = await api.get("/classes");

  return response.data;
}

export interface CreateClassPayload {
  level: string;
}

export async function createClass(
  data: CreateClassPayload,
) {
  const response = await api.post(
    "/classes",
    data,
  );

  return response.data;
}

export async function getClassDetails(
  classId: string,
) {
  const response = await api.get(
    `/classes/${classId}/details`,
  );

  return response.data;
}

export async function getSubjectPerformance(
  classId: string,
  subjectId: string,
) {
  const response = await api.get(
    `/classes/${classId}/subjects/${subjectId}/performance`,
  );

  return response.data;
}