import api from "@/lib/axios";

export async function getSubjects() {
  const response = await api.get(
    "/subjects",
  );

  return response.data;
}
