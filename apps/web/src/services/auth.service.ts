import api from "@/lib/axios";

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

  }

}