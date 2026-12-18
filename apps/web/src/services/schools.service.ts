import api from "@/lib/axios";

export async function getSchools() {
  const response = await api.get("/schools");

  return response.data;
}
