import api from "@/lib/axios";

export interface Topic {
  id: string;
  name: string;
  isActive: boolean;
  subjectId: string;
}

export async function getSubjectTopics(
  subjectId: string,
) {
  const response = await api.get(
    `/subjects/${subjectId}/topics`,
  );

  return response.data;
}

export interface CreateTopicPayload {
  name: string;
}

export async function createTopic(
  subjectId: string,
  data: CreateTopicPayload,
) {
  const response = await api.post(
    `/subjects/${subjectId}/topics`,
    data,
  );

  return response.data;
}

export interface UpdateTopicPayload {
  name?: string;
  isActive?: boolean;
}

export async function updateTopic(
  topicId: string,
  data: UpdateTopicPayload,
) {
  const response = await api.patch(
    `/topics/${topicId}`,
    data,
  );

  return response.data;
}
