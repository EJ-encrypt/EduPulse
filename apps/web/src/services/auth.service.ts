import api from "@/lib/axios";
import { clearCachedPreferences } from "@/lib/preferences";

import {
  removeToken,
} from "@/lib/auth";


export interface LoginPayload {

  identifier: string;

  password: string;

}


export async function login(
  data: LoginPayload,
) {

  const response =
    await api.post(
      "/auth/login",
      data,
    );


  return response.data;

}


export async function logout() {

  try {

    await api.post("/auth/logout");

  } finally {

    removeToken();

    // Shared lab PCs: the next person shouldn't inherit this user's theme.
    clearCachedPreferences();

  }

}


export interface AuthProfile {
  id: string;
  schoolId: string | null;
  email: string | null;
  role: string;
  firstName: string;
  lastName: string;
}


export async function getProfile(): Promise<AuthProfile> {

  const response =
    await api.get("/auth/profile");


  return response.data;

}