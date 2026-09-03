import api from "@/lib/axios";

export interface CreateStudentPayload {
  firstName: string;
  lastName: string;
  classId: string;
}

export async function createStudent(
  data: CreateStudentPayload,
) {
  const response = await api.post(
    "/students",
    data,
  );

  return response.data;
}

export async function getStudentDashboard() {
  const response = await api.get(
    "/students/dashboard",
  );

  return response.data;
}

export async function getStudentSubjects() {
  const response = await api.get(
    "/students/subjects",
  );

  return response.data;
}

export async function getSubjectQuizzes(
  subjectId: string,
) {
  const response = await api.get(
    `/students/subjects/${subjectId}/quizzes`,
  );

  return response.data;
}