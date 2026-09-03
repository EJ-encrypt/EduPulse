import api from "@/lib/axios";

export interface CreateTeacherPayload {
  firstName: string;
  lastName: string;
  email: string;
}

export async function createTeacher(
  data: CreateTeacherPayload,
) {
  const response = await api.post(
    "/teachers",
    data,
  );

  return response.data;
}

export async function getSchoolTeachers() {
  const response = await api.get(
    "/schools/me/teachers",
  );

  return response.data;
}
