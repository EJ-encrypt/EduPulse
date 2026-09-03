import api from "@/lib/axios";

export async function getSchools() {
  const response = await api.get("/schools");

  return response.data;
}

export async function getSchoolStudents() {
  const response = await api.get("/schools/students");

  return response.data;
}