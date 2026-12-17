import api from "@/lib/axios";

export type Theme = "light" | "dark" | "system";

export interface Preferences {
  theme: Theme;
  reduceMotion: boolean;
  notifications: boolean;
  showTips: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "light",
  reduceMotion: false,
  notifications: true,
  showTips: true,
};

export interface Account {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  studentId: string | null;
  role: "SUPER_ADMIN" | "SCHOOL_ADMIN" | "TEACHER" | "STUDENT" | "PARENT";
  lastLoginAt: string | null;
  createdAt: string;
  preferences: Preferences;
  class: { id: string; level: string } | null;
  school: { id: string; name: string; email: string | null; address: string | null } | null;
  teachingAssignments: { class: { id: string; level: string }; subject: { id: string; name: string } }[];
}

export async function getAccount(): Promise<Account> {
  return (await api.get("/account/me")).data;
}

export async function getPreferences(): Promise<Preferences> {
  return (await api.get("/account/preferences")).data;
}

export async function updatePreferences(patch: Partial<Preferences>): Promise<Preferences> {
  return (await api.patch("/account/preferences", patch)).data;
}

export async function changePassword(currentPassword: string, newPassword: string) {
  return (await api.patch("/account/password", { currentPassword, newPassword })).data;
}
