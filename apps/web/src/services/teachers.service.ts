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

export async function updateTeacherStatus(
  teacherId: string,
  isActive: boolean,
) {
  const response = await api.patch(
    `/teachers/${teacherId}/status`,
    { isActive },
  );

  return response.data;
}
