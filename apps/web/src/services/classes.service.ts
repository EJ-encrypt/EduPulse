import api from "@/lib/axios";

export async function getSchoolClasses() {
  const response = await api.get("/classes");

  return response.data;
}