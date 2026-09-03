import api from "@/lib/axios";

export async function getSubjects() {
  const response = await api.get(
    "/subjects",
  );

  return response.data;
}

export interface CreateSubjectPayload {
  name: string;
}

export async function createSubject(
  data: CreateSubjectPayload,
) {
  const response = await api.post(
    "/subjects",
    data,
  );

  return response.data;
}
